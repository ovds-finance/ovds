import { Injectable, UnauthorizedException, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { VerificationStatus } from '@ovds/database';
import { BCryptSaltRounds, JWT_REFRESH_EXPIRY, getLoginRedirectForRole, isMachineRole } from '@ovds/shared';
import { Role } from '@ovds/shared/types/roles';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

import { AccountLockoutService } from '../common/account-lockout.service';
import { OtpService } from '../common/otp.service';
import { PrismaService } from '../common/prisma.service';
import { generateApiKey, hashToken, generateSecureToken } from '../common/security.util';
import { TokenBlacklistService } from '../common/token-blacklist.service';

import { UserAdminService } from './user-admin.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly accountLockoutService: AccountLockoutService,
    private readonly otpService: OtpService,
    private readonly tokenBlacklistService: TokenBlacklistService,
    readonly userAdmin: UserAdminService,
  ) {}

  async validateUser(loginId: string, password: string): Promise<any> {
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email: loginId }, { username: loginId }] },
    });
    if (!user || !user.password) return null;

    if (!user.isActive) {
      throw new ConflictException('Account is disabled. Please contact support.');
    }

    const isLocked = await this.accountLockoutService.isLocked(user.id);
    if (isLocked) {
      const remainingSeconds = await this.accountLockoutService.getRemainingLockoutTime(user.id);
      throw new ConflictException(
        `Account is locked. Try again in ${Math.ceil(remainingSeconds / 60)} minutes.`,
      );
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      const result = await this.accountLockoutService.recordFailedAttempt(user.id);
      if (result.locked) {
        throw new ConflictException(
          'Account locked due to too many failed attempts. Try again in 15 minutes.',
        );
      }
      if (result.remainingAttempts > 0) {
        throw new UnauthorizedException(
          `Invalid credentials. ${result.remainingAttempts} attempts remaining before account lockout.`,
        );
      }
      return null;
    }

    await this.accountLockoutService.recordSuccessfulLogin(user.id);
    return user;
  }

  async login(user: any) {
    let resolvedCompanyId: string | null = user.companyId ?? null;
    if (!resolvedCompanyId) {
      const employee = await this.prisma.employee.findFirst({
        where: { userId: user.id },
        select: { companyId: true },
      });
      resolvedCompanyId = employee?.companyId ?? null;
    }

    const jti = generateSecureToken(16);
    const payload = { email: user.email, sub: user.id, role: user.role, jti, companyId: resolvedCompanyId };
    const accessToken  = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      expiresIn: JWT_REFRESH_EXPIRY,
    });
    await this.tokenBlacklistService.blacklistAllUserTokens(user.id);

    const roleStr      = (user.role ?? Role.EMPLOYEE) as Role;
    const isMachineToken = isMachineRole(roleStr);
    const redirectPath = isMachineToken ? null : getLoginRedirectForRole(roleStr);

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      redirectPath,
      isMachineToken,
      user: { id: user.id, username: user.username, email: user.email, role: user.role, companyId: resolvedCompanyId },
    };
  }

  async validateToken(token: string) {
    try {
      return this.jwtService.verify(token);
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }

  async emailExists(email: string): Promise<boolean> {
    const user = await this.prisma.user.findFirst({ where: { email }, select: { id: true } });
    return !!user;
  }

  async register(data: {
    email: string;
    password: string;
    username: string;
    companyId?: string;
    firstName?: string;
    lastName?: string;
    companyName?: string;
    phone?: string;
    businessType?: string;
    registrationType?: string;
    website?: string;
    referralCode?: string;
    role?: string;
    targetSystem?: string;
    tin?: string;
    tradeLicenseNo?: string;
    tradeLicenseExpiry?: string;
  }) {
    if (await this.emailExists(data.email.trim().toLowerCase())) {
      throw new ConflictException('An account with this email already exists.');
    }

    const hashed      = await bcrypt.hash(data.password, BCryptSaltRounds);
    const userRole    = Role.GUEST_PENDING_VERIFICATION;
    const businessType = data.businessType as any || 'PRIVATE_LIMITED_COMPANY';
    const targetSystem = data.targetSystem as any || 'PORTAL';
    const username = data.username ||
      data.tin ||
      [data.firstName, data.lastName].filter(Boolean).join(' ').toLowerCase().replace(/\s+/g, '.') ||
      data.email.split('@')[0];

    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email: data.email.trim().toLowerCase(), username, password: hashed, companyId: data.companyId, role: userRole },
        select: { id: true, email: true, username: true, role: true, createdAt: true },
      });
      const verification = await tx.userVerification.create({
        data: {
          userId: user.id, businessType, targetSystem,
          phoneNumber: data.phone, tin: data.tin, companyName: data.companyName,
          tradeLicenseNo: data.tradeLicenseNo,
          tradeLicenseExpiry: data.tradeLicenseExpiry ? new Date(data.tradeLicenseExpiry) : null,
          registrationStep: 1, currentPhase: 1,
          metadata: JSON.stringify({ firstName: data.firstName, lastName: data.lastName, website: data.website, referralCode: data.referralCode, registrationType: data.registrationType }),
        },
      });
      await tx.verificationAuditTrail.create({
        data: {
          userVerificationId: verification.id, action: 'PHASE1_REGISTRATION_COMPLETED',
          actor: 'USER', actorId: user.id,
          newState: JSON.stringify({ businessType, targetSystem, role: userRole, phase: 1 }),
          integrityHash: uuidv4(),
        },
      });
      return user;
    });

    const payload = { email: result.email ?? '', sub: result.id, role: userRole, jti: generateSecureToken(16), companyId: data.companyId ?? null };
    return {
      access_token:  this.jwtService.sign(payload),
      refresh_token: this.jwtService.sign(payload, { secret: this.config.get<string>('JWT_REFRESH_SECRET'), expiresIn: JWT_REFRESH_EXPIRY }),
      redirectPath: null,
      isMachineToken: false,
      user: { ...result, firstName: data.firstName, lastName: data.lastName, phase: 1, message: 'Registration complete. Please proceed to Phase 2: Regulatory Verification.' },
    };
  }

  // ── Phase 2: Regulatory Verification Pipeline ─────────────────────────────

  async submitTinVerification(userId: string, tin: string) {
    const verification = await this.prisma.userVerification.findUnique({ where: { userId }, include: { tinVerification: true } });
    if (!verification) throw new NotFoundException('Verification record not found. Complete Phase 1 registration first.');
    if (verification.tinVerification) throw new ConflictException('TIN verification already submitted.');

    const morResponse = await this.callMorETaxValidation(tin);
    const tinVerification = await this.prisma.tinVerification.create({
      data: {
        userVerificationId: verification.id, tin,
        morResponse: JSON.stringify(morResponse), taxpayerName: morResponse.taxpayerName,
        taxpayerStatus: morResponse.status,
        status: morResponse.valid ? VerificationStatus.APPROVED : VerificationStatus.REJECTED,
        submittedAt: new Date(), verifiedAt: morResponse.valid ? new Date() : null,
        attempts: 1, lastAttemptAt: new Date(),
      },
    });
    await this.prisma.userVerification.update({ where: { userId }, data: { currentPhase: 2, tin, registrationStep: 2 } });
    await this.createAuditTrail(verification.id, 'TIN_SUBMITTED', 'USER', userId, { tin, morResponse });
    if (morResponse.valid && (verification.targetSystem === 'PORTAL' || verification.targetSystem === 'OVDS_SYNC')) {
      await this.elevateUserRole(userId, Role.VERIFIED_TAXPAYER, 'TIN_VERIFICATION_APPROVED');
    }
    return { success: true, data: tinVerification };
  }

  async submitPosCertificate(userId: string, data: { certificateNumber: string; deviceSerialNumber: string; deviceModel?: string; manufacturer?: string; registrationDate: string; expiryDate?: string; certificateFileUrl?: string }) {
    const verification = await this.prisma.userVerification.findUnique({ where: { userId }, include: { posCertificate: true } });
    if (!verification) throw new NotFoundException('Verification record not found.');
    if (verification.targetSystem !== 'OVDS_SYNC') throw new BadRequestException('POS certificate only applicable for ovds-sync target system.');
    if (verification.posCertificate) throw new ConflictException('POS certificate already submitted.');

    const posCertificate = await this.prisma.posCertificate.create({
      data: {
        userVerificationId: verification.id, certificateNumber: data.certificateNumber,
        deviceSerialNumber: data.deviceSerialNumber, deviceModel: data.deviceModel,
        manufacturer: data.manufacturer, registrationDate: new Date(data.registrationDate),
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        certificateFileUrl: data.certificateFileUrl, status: VerificationStatus.SUBMITTED, submittedAt: new Date(),
      },
    });
    await this.prisma.userVerification.update({ where: { userId }, data: { registrationStep: 3 } });
    await this.createAuditTrail(verification.id, 'POS_CERTIFICATE_SUBMITTED', 'USER', userId, data);
    return { success: true, data: posCertificate };
  }

  async submitAabeCertificate(userId: string, data: { practicingCertNumber: string; firmName: string; firmRegistrationNumber?: string; certificateExpiry: string; certificateFileUrl?: string }) {
    const verification = await this.prisma.userVerification.findUnique({ where: { userId }, include: { aabeCertificate: true } });
    if (!verification) throw new NotFoundException('Verification record not found.');
    if (verification.targetSystem !== 'EXTERNAL_AUDITOR') throw new BadRequestException('AABE certificate only applicable for External Auditor target system.');
    if (verification.aabeCertificate) throw new ConflictException('AABE certificate already submitted.');

    const aabeCertificate = await this.prisma.aabeCertificate.create({
      data: {
        userVerificationId: verification.id, practicingCertNumber: data.practicingCertNumber,
        firmName: data.firmName, firmRegistrationNumber: data.firmRegistrationNumber,
        certificateExpiry: new Date(data.certificateExpiry), certificateFileUrl: data.certificateFileUrl,
        status: VerificationStatus.SUBMITTED, submittedAt: new Date(),
      },
    });
    await this.prisma.userVerification.update({ where: { userId }, data: { registrationStep: 3 } });
    await this.createAuditTrail(verification.id, 'AABE_CERTIFICATE_SUBMITTED', 'USER', userId, data);
    return { success: true, data: aabeCertificate };
  }

  async morOfficerReviewPosCertificate(certificateId: string, officerId: string, action: 'APPROVE' | 'REJECT', notes?: string) {
    const certificate = await this.prisma.posCertificate.findUnique({ where: { id: certificateId }, include: { userVerification: { include: { user: true } } } });
    if (!certificate) throw new NotFoundException('POS certificate not found.');

    const newStatus = action === 'APPROVE' ? VerificationStatus.APPROVED : VerificationStatus.REJECTED;
    await this.prisma.posCertificate.update({ where: { id: certificateId }, data: { status: newStatus, reviewedAt: new Date(), reviewedBy: officerId, reviewNotes: notes, morOfficerId: officerId } });
    await this.createAuditTrail(certificate.userVerificationId, `POS_CERTIFICATE_${action}`, 'MOR_OFFICER', officerId, { certificateId, notes });
    if (action === 'APPROVE') {
      await this.elevateUserRole(certificate.userVerification.userId, Role.VERIFIED_POS_SYNC, 'POS_CERTIFICATE_APPROVED');
      await this.generatePosSyncApiKey(certificate.userVerification.userId);
    }
    return { success: true, status: newStatus };
  }

  async aabeRegistryReviewCertificate(certificateId: string, reviewerId: string, action: 'APPROVE' | 'REJECT', notes?: string) {
    const certificate = await this.prisma.aabeCertificate.findUnique({ where: { id: certificateId }, include: { userVerification: { include: { user: true } } } });
    if (!certificate) throw new NotFoundException('AABE certificate not found.');

    const newStatus = action === 'APPROVE' ? VerificationStatus.APPROVED : VerificationStatus.REJECTED;
    await this.prisma.aabeCertificate.update({ where: { id: certificateId }, data: { status: newStatus, reviewedAt: new Date(), reviewedBy: reviewerId, reviewNotes: notes, aabeRegistryConfirmed: action === 'APPROVE' } });
    await this.createAuditTrail(certificate.userVerificationId, `AABE_CERTIFICATE_${action}`, 'AABE_REGISTRY', reviewerId, { certificateId, notes });
    if (action === 'APPROVE') {
      await this.elevateUserRole(certificate.userVerification.userId, Role.VERIFIED_AUDITOR, 'AABE_CERTIFICATE_APPROVED');
    }
    return { success: true, status: newStatus };
  }

  async getVerificationStatus(userId: string) {
    const verification = await this.prisma.userVerification.findUnique({
      where: { userId },
      include: { tinVerification: true, posCertificate: true, aabeCertificate: true, auditTrail: { orderBy: { createdAt: 'desc' }, take: 20 } },
    });
    if (!verification) return { success: true, data: null, phase: 1 };
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    return { success: true, data: verification, currentRole: user?.role, phase: verification.currentPhase };
  }

  async elevateUserRole(userId: string, newRole: Role, trigger: string) {
    await this.prisma.user.update({ where: { id: userId }, data: { role: newRole } });
    await this.prisma.userVerification.update({ where: { userId }, data: { currentPhase: 3 } });
    await this.tokenBlacklistService.blacklistAllUserTokens(userId);
    await this.createAuditTrail(userId, `ROLE_ELEVATED_TO_${newRole}`, 'SYSTEM', 'system', { trigger });
    return { success: true, newRole };
  }

  async generatePosSyncApiKey(userId: string) {
    const { key, prefix } = generateApiKey();
    const keyHash = await hashToken(key);
    const apiKey = await this.prisma.apiKey.create({
      data: { userId, name: 'POS Sync Integration', keyHash, keyPrefix: prefix, scopes: JSON.stringify(['pos:sync:write', 'device:status:update']), isActive: true },
    });
    return { success: true, data: { ...apiKey, plaintextKey: key } };
  }

  async blacklistToken(token: string): Promise<void> {
    await this.tokenBlacklistService.blacklistToken(token);
  }

  async changePassword(userId: string, oldPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.password) throw new NotFoundException('User not found');
    const match = await bcrypt.compare(oldPassword, user.password);
    if (!match) throw new UnauthorizedException('Invalid old password');
    const hashed = await bcrypt.hash(newPassword, BCryptSaltRounds);
    await this.prisma.user.update({ where: { id: userId }, data: { password: hashed } });
    await this.tokenBlacklistService.blacklistAllUserTokens(userId);
    return { success: true };
  }

  async changePasswordByEmail(email: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new NotFoundException('User not found');
    const isLocked = await this.accountLockoutService.isLocked(user.id);
    if (isLocked) {
      const remainingSeconds = await this.accountLockoutService.getRemainingLockoutTime(user.id);
      throw new ConflictException(`Account is locked. Try again in ${Math.ceil(remainingSeconds / 60)} minutes.`);
    }
    const hashed = await bcrypt.hash(newPassword, BCryptSaltRounds);
    await this.prisma.user.update({ where: { id: user.id }, data: { password: hashed } });
    await this.accountLockoutService.recordSuccessfulLogin(user.id);
    await this.tokenBlacklistService.blacklistAllUserTokens(user.id);
    return { success: true };
  }

  async refreshToken(userId: string, oldRefreshToken?: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');
    if (oldRefreshToken) {
      const refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET');
      try {
        this.jwtService.verify(oldRefreshToken, { secret: refreshSecret });
        await this.tokenBlacklistService.blacklistToken(oldRefreshToken, userId);
      } catch {
        throw new UnauthorizedException('Refresh token is invalid or has expired. Please log in again.');
      }
    }
    const jti = generateSecureToken(16);
    const companyId = (await this.prisma.employee.findFirst({ where: { userId: user.id }, select: { companyId: true } }))?.companyId || null;
    const payload = { email: user.email ?? '', sub: user.id, role: user.role, jti, companyId };
    return {
      access_token:  this.jwtService.sign(payload),
      refresh_token: this.jwtService.sign(payload, { secret: this.config.get<string>('JWT_REFRESH_SECRET'), expiresIn: JWT_REFRESH_EXPIRY }),
    };
  }

  async apiKeys(userId: string) {
    return this.prisma.userApp.findMany({
      where: { userId },
      select: { id: true, name: true, keyPrefix: true, lastUsedAt: true, createdAt: true },
    });
  }

  async createApiKey(userId: string, name: string) {
    const { key, prefix } = generateApiKey();
    const keyHash = await hashToken(key);
    return this.prisma.userApp.create({
      data: { userId, name, key: keyHash, keyPrefix: prefix },
      select: { id: true, name: true, keyPrefix: true, createdAt: true },
    });
  }

  async deleteApiKey(userId: string, keyId: string) {
    await this.prisma.userApp.deleteMany({ where: { id: keyId, userId } });
    return { success: true };
  }

  // ── User admin — delegated to UserAdminService ────────────────────────────

  listUsers(params: { page?: number; limit?: number; search?: string; companyId?: string }) {
    return this.userAdmin.listUsers(params);
  }

  updateUser(
    id: string,
    data: { username?: string; email?: string; role?: string; isActive?: boolean; isLocked?: boolean; companyId?: string },
    actor?: { userId?: string; role?: string; companyId?: string | null },
  ) {
    return this.userAdmin.updateUser(id, data, actor);
  }

  deleteUser(id: string)                               { return this.userAdmin.deleteUser(id); }
  resetUserPassword(id: string, newPassword: string)   { return this.userAdmin.resetUserPassword(id, newPassword); }
  assignUserRoles(userId: string, roleIds: string[])   { return this.userAdmin.assignUserRoles(userId, roleIds); }
  getUserRoles(userId: string)                         { return this.userAdmin.getUserRoles(userId); }
  getMe(userId: string)                                { return this.userAdmin.getMe(userId); }
  saveFcmToken(userId: string, token: string)          { return this.userAdmin.saveFcmToken(userId, token); }

  // ── Private helpers ───────────────────────────────────────────────────────

  private async callMorETaxValidation(tin: string): Promise<{ valid: boolean; taxpayerName?: string; status?: string; rawResponse: any }> {
    const mockValid = tin.length === 10 && /^\d{10}$/.test(tin);
    return { valid: mockValid, taxpayerName: mockValid ? 'Verified Taxpayer Name' : undefined, status: mockValid ? 'ACTIVE' : 'INVALID', rawResponse: { tin, validatedAt: new Date().toISOString() } };
  }

  private async createAuditTrail(userVerificationId: string, action: string, actor: string, actorId: string, newState: any, previousState?: any) {
    await this.prisma.verificationAuditTrail.create({
      data: { userVerificationId, action, actor, actorId, previousState: previousState ? JSON.stringify(previousState) : null, newState: JSON.stringify(newState), integrityHash: uuidv4() },
    });
  }
}
