import { Injectable, UnauthorizedException, NotFoundException, ConflictException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { BCryptSaltRounds, JWT_REFRESH_EXPIRY, getLoginRedirectForRole, isMachineRole, isSuperUser } from '@ovds/shared';
// Deep import for the canonical role table: `@ovds/shared`'s barrel pulls in the
// frontend RBAC/section-access data, and the role enum must stay a pure leaf so
// authorization never depends on UI navigation tables.
import { Role, SUPER_USER_ROLES } from '@ovds/shared/types/roles';
import { VerificationStatus } from '@ovds/database';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

import { AccountLockoutService } from '../common/account-lockout.service';
import { OtpService } from '../common/otp.service';
import { PrismaService } from '../common/prisma.service';
import { generateApiKey, hashToken, generateSecureToken } from '../common/security-utils';
import { TokenBlacklistService } from '../common/token-blacklist.service';

/**
 * Every canonical role, most privileged first.
 *
 * Used to reject role values that are not in the Prisma `Role` enum and to rank
 * roles when deciding whether a self-service change would be a promotion.
 */
const ALL_ROLES: readonly string[] = Object.values(Role);

/** Privilege ordering used by the self-service demotion check. */
const ROLE_HIERARCHY_ORDER: readonly string[] = [
  'CLIENT',
  'DATA_CLERK',
  'EMPLOYEE',
  'PARTNER',
  'TAXPAYER',
  'BANK_LIAISON',
  'SALES',
  'PURCHASES',
  'CRM',
  'PROJECT_MANAGER',
  'IFRS_OFFICER',
  'HR',
  'SECURITY',
  'COMPLIANCE',
  'EXTERNAL_AUDITOR',
  'AUDITOR',
  'ACCOUNTING',
  'FINANCE',
  'OVDS',
  'MOR_COLLECTOR',
  'DEVELOPER',
  'POS_SYNC_MACHINE',
  'ADMIN',
];


@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly accountLockoutService: AccountLockoutService,
    private readonly otpService: OtpService,
    private readonly tokenBlacklistService: TokenBlacklistService,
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
    // Resolve companyId: prefer the user's direct FK, fall back to employee record.
    // This ensures users assigned directly to a company (e.g. ADMIN, FINANCE) get
    // the correct tenant scope in their JWT without requiring an employee record.
    let resolvedCompanyId: string | null = user.companyId ?? null;
    if (!resolvedCompanyId) {
      const employee = await this.prisma.employee.findFirst({
        where: { userId: user.id },
        select: { companyId: true },
      });
      resolvedCompanyId = employee?.companyId ?? null;
    }

    const jti = generateSecureToken(16);
    const payload: { email: string; sub: string; role: string; jti: string; companyId: string | null } = {
      email: user.email,
      sub: user.id,
      role: user.role,
      jti,
      companyId: resolvedCompanyId,
    };
    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      expiresIn: JWT_REFRESH_EXPIRY,
    });
    await this.tokenBlacklistService.blacklistAllUserTokens(user.id);

    // Compute role-based app-shell redirect for the frontend.
    // POS_SYNC_MACHINE is a service account — no UI redirect, the caller
    // should treat the access_token as an API token instead.
    const roleStr = (user.role ?? Role.EMPLOYEE) as Role;
    const isMachineToken = isMachineRole(roleStr);
    const redirectPath = isMachineToken ? null : getLoginRedirectForRole(roleStr);

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      redirectPath,
      isMachineToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        companyId: resolvedCompanyId,
      },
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
    // Extended registration fields from the multi-step form
    firstName?: string;
    lastName?: string;
    companyName?: string;
    phone?: string;
    businessType?: string;
    registrationType?: string;
    website?: string;
    referralCode?: string;
    role?: string;
    // Phase 1: Public Landing & Account Creation
    targetSystem?: string; // PORTAL, OVDS_SYNC, OVDS_MOR, EXTERNAL_AUDITOR
    tin?: string;
    tradeLicenseNo?: string;
    tradeLicenseExpiry?: string;
  }) {
    // Guard: reject duplicate emails with a clean 409
    if (await this.emailExists(data.email.trim().toLowerCase())) {
      throw new ConflictException('An account with this email already exists.');
    }

    const hashed = await bcrypt.hash(data.password, BCryptSaltRounds);

    // Phase 1: Always assign GUEST_PENDING_VERIFICATION as baseline role
    // The user must complete Phase 2 regulatory verification to elevate privileges
    const userRole = Role.GUEST_PENDING_VERIFICATION;

    // Build the username from firstName+lastName if not explicitly provided
    // For Phase 1, we use the TIN as username if provided, otherwise generate from name/email
    const username = data.username ||
      data.tin ||
      [data.firstName, data.lastName].filter(Boolean).join(' ').toLowerCase().replace(/\s+/g, '.') ||
      data.email.split('@')[0];

    // Parse business type and target system
    const businessType = data.businessType as any || 'PRIVATE_LIMITED_COMPANY';
    const targetSystem = data.targetSystem as any || 'PORTAL';

    // Create user and verification record in a transaction
    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: data.email.trim().toLowerCase(),
          username,
          password: hashed,
          companyId: data.companyId,
          role: userRole,
        },
        select: {
          id: true, email: true, username: true, role: true, createdAt: true,
        },
      });

      // Create UserVerification record for Phase 2 pipeline
      const verification = await tx.userVerification.create({
        data: {
          userId: user.id,
          businessType,
          targetSystem,
          phoneNumber: data.phone,
          tin: data.tin,
          companyName: data.companyName,
          tradeLicenseNo: data.tradeLicenseNo,
          tradeLicenseExpiry: data.tradeLicenseExpiry ? new Date(data.tradeLicenseExpiry) : null,
          registrationStep: 1,
          currentPhase: 1,
          metadata: JSON.stringify({
            firstName: data.firstName,
            lastName: data.lastName,
            website: data.website,
            referralCode: data.referralCode,
            registrationType: data.registrationType,
          }),
        },
      });

      // Create initial audit trail entry
      await tx.verificationAuditTrail.create({
        data: {
          userVerificationId: verification.id,
          action: 'PHASE1_REGISTRATION_COMPLETED',
          actor: 'USER',
          actorId: user.id,
          newState: JSON.stringify({
            businessType,
            targetSystem,
            role: userRole,
            phase: 1,
          }),
          integrityHash: uuidv4(), // In production, use proper HMAC
        },
      });

      return user;
    });

    // Issue a JWT with GUEST_PENDING_VERIFICATION role
    const payload: { email: string; sub: string; role: string; jti: string; companyId: string | null } = {
      email: result.email ?? '',
      sub: result.id,
      role: userRole,
      jti: generateSecureToken(16),
      companyId: data.companyId ?? null,
    };

    const access_token = this.jwtService.sign(payload);
    const refresh_token = this.jwtService.sign(payload, {
      secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      expiresIn: JWT_REFRESH_EXPIRY,
    });

    // GUEST_PENDING_VERIFICATION has no UI redirect - they stay on landing page
    const redirectPath = null;

    return {
      access_token,
      refresh_token,
      redirectPath,
      isMachineToken: false,
      user: {
        ...result,
        firstName: data.firstName,
        lastName: data.lastName,
        phase: 1,
        message: 'Registration complete. Please proceed to Phase 2: Regulatory Verification.',
      },
    };
  }

  // ─── Phase 2: Regulatory Verification Pipeline ────────────────────────────────

  /**
   * Submit TIN for MoR verification
   * Called by user after Phase 1 registration
   */
  async submitTinVerification(userId: string, tin: string) {
    const verification = await this.prisma.userVerification.findUnique({
      where: { userId },
      include: { tinVerification: true },
    });

    if (!verification) {
      throw new NotFoundException('Verification record not found. Complete Phase 1 registration first.');
    }

    if (verification.tinVerification) {
      throw new ConflictException('TIN verification already submitted.');
    }

    // Call MoR e-Tax validation API (placeholder - implement actual integration)
    const morResponse = await this.callMorETaxValidation(tin);

    const tinVerification = await this.prisma.tinVerification.create({
      data: {
        userVerificationId: verification.id,
        tin,
        morResponse: JSON.stringify(morResponse),
        taxpayerName: morResponse.taxpayerName,
        taxpayerStatus: morResponse.status,
        status: morResponse.valid ? VerificationStatus.APPROVED : VerificationStatus.REJECTED,
        submittedAt: new Date(),
        verifiedAt: morResponse.valid ? new Date() : null,
        attempts: 1,
        lastAttemptAt: new Date(),
      },
    });

    // Update user verification phase
    await this.prisma.userVerification.update({
      where: { userId },
      data: {
        currentPhase: 2,
        tin,
        registrationStep: 2,
      },
    });

    // Create audit trail
    await this.createAuditTrail(verification.id, 'TIN_SUBMITTED', 'USER', userId, {
      tin,
      morResponse,
    });

    // If approved and target system is PORTAL or OVDS_SYNC, elevate role
    if (morResponse.valid && (verification.targetSystem === 'PORTAL' || verification.targetSystem === 'OVDS_SYNC')) {
      await this.elevateUserRole(userId, Role.VERIFIED_TAXPAYER, 'TIN_VERIFICATION_APPROVED');
    }

    return { success: true, data: tinVerification };
  }

  /**
   * Submit POS Certificate for ovds-sync verification
   * Called by user selecting ovds-sync target system
   */
  async submitPosCertificate(userId: string, data: {
    certificateNumber: string;
    deviceSerialNumber: string;
    deviceModel?: string;
    manufacturer?: string;
    registrationDate: string;
    expiryDate?: string;
    certificateFileUrl?: string;
  }) {
    const verification = await this.prisma.userVerification.findUnique({
      where: { userId },
      include: { posCertificate: true },
    });

    if (!verification) {
      throw new NotFoundException('Verification record not found.');
    }

    if (verification.targetSystem !== 'OVDS_SYNC') {
      throw new BadRequestException('POS certificate only applicable for ovds-sync target system.');
    }

    if (verification.posCertificate) {
      throw new ConflictException('POS certificate already submitted.');
    }

    const posCertificate = await this.prisma.posCertificate.create({
      data: {
        userVerificationId: verification.id,
        certificateNumber: data.certificateNumber,
        deviceSerialNumber: data.deviceSerialNumber,
        deviceModel: data.deviceModel,
        manufacturer: data.manufacturer,
        registrationDate: new Date(data.registrationDate),
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        certificateFileUrl: data.certificateFileUrl,
        status: VerificationStatus.SUBMITTED,
        submittedAt: new Date(),
      },
    });

    await this.prisma.userVerification.update({
      where: { userId },
      data: { registrationStep: 3 },
    });

    await this.createAuditTrail(verification.id, 'POS_CERTIFICATE_SUBMITTED', 'USER', userId, data);

    return { success: true, data: posCertificate };
  }

  /**
   * Submit AABE Practicing Certificate for External Auditor verification
   * Called by user selecting EXTERNAL_AUDITOR target system
   */
  async submitAabeCertificate(userId: string, data: {
    practicingCertNumber: string;
    firmName: string;
    firmRegistrationNumber?: string;
    certificateExpiry: string;
    certificateFileUrl?: string;
  }) {
    const verification = await this.prisma.userVerification.findUnique({
      where: { userId },
      include: { aabeCertificate: true },
    });

    if (!verification) {
      throw new NotFoundException('Verification record not found.');
    }

    if (verification.targetSystem !== 'EXTERNAL_AUDITOR') {
      throw new BadRequestException('AABE certificate only applicable for External Auditor target system.');
    }

    if (verification.aabeCertificate) {
      throw new ConflictException('AABE certificate already submitted.');
    }

    const aabeCertificate = await this.prisma.aabeCertificate.create({
      data: {
        userVerificationId: verification.id,
        practicingCertNumber: data.practicingCertNumber,
        firmName: data.firmName,
        firmRegistrationNumber: data.firmRegistrationNumber,
        certificateExpiry: new Date(data.certificateExpiry),
        certificateFileUrl: data.certificateFileUrl,
        status: VerificationStatus.SUBMITTED,
        submittedAt: new Date(),
      },
    });

    await this.prisma.userVerification.update({
      where: { userId },
      data: { registrationStep: 3 },
    });

    await this.createAuditTrail(verification.id, 'AABE_CERTIFICATE_SUBMITTED', 'USER', userId, data);

    return { success: true, data: aabeCertificate };
  }

  /**
   * MoR Officer: Approve/Reject POS Certificate
   * Called from ovds-mor backend
   */
  async morOfficerReviewPosCertificate(
    certificateId: string,
    officerId: string,
    action: 'APPROVE' | 'REJECT',
    notes?: string
  ) {
    const certificate = await this.prisma.posCertificate.findUnique({
      where: { id: certificateId },
      include: { userVerification: { include: { user: true } } },
    });

    if (!certificate) {
      throw new NotFoundException('POS certificate not found.');
    }

    const newStatus = action === 'APPROVE' ? VerificationStatus.APPROVED : VerificationStatus.REJECTED;

    await this.prisma.posCertificate.update({
      where: { id: certificateId },
      data: {
        status: newStatus,
        reviewedAt: new Date(),
        reviewedBy: officerId,
        reviewNotes: notes,
        morOfficerId: officerId,
      },
    });

    await this.createAuditTrail(certificate.userVerificationId, `POS_CERTIFICATE_${action}`, 'MOR_OFFICER', officerId, {
      certificateId,
      notes,
    });

    // If approved, elevate user to VERIFIED_POS_SYNC and generate API key
    if (action === 'APPROVE') {
      await this.elevateUserRole(certificate.userVerification.userId, Role.VERIFIED_POS_SYNC, 'POS_CERTIFICATE_APPROVED');
      await this.generatePosSyncApiKey(certificate.userVerification.userId);
    }

    return { success: true, status: newStatus };
  }

  /**
   * AABE Registry: Approve/Reject Practicing Certificate
   */
  async aabeRegistryReviewCertificate(
    certificateId: string,
    reviewerId: string,
    action: 'APPROVE' | 'REJECT',
    notes?: string
  ) {
    const certificate = await this.prisma.aabeCertificate.findUnique({
      where: { id: certificateId },
      include: { userVerification: { include: { user: true } } },
    });

    if (!certificate) {
      throw new NotFoundException('AABE certificate not found.');
    }

    const newStatus = action === 'APPROVE' ? VerificationStatus.APPROVED : VerificationStatus.REJECTED;

    await this.prisma.aabeCertificate.update({
      where: { id: certificateId },
      data: {
        status: newStatus,
        reviewedAt: new Date(),
        reviewedBy: reviewerId,
        reviewNotes: notes,
        aabeRegistryConfirmed: action === 'APPROVE',
      },
    });

    await this.createAuditTrail(certificate.userVerificationId, `AABE_CERTIFICATE_${action}`, 'AABE_REGISTRY', reviewerId, {
      certificateId,
      notes,
    });

    // If approved, elevate user to VERIFIED_AUDITOR
    if (action === 'APPROVE') {
      await this.elevateUserRole(certificate.userVerification.userId, Role.VERIFIED_AUDITOR, 'AABE_CERTIFICATE_APPROVED');
    }

    return { success: true, status: newStatus };
  }

  /**
   * Get verification status for a user
   */
  async getVerificationStatus(userId: string) {
    const verification = await this.prisma.userVerification.findUnique({
      where: { userId },
      include: {
        tinVerification: true,
        posCertificate: true,
        aabeCertificate: true,
        auditTrail: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });

    if (!verification) {
      return { success: true, data: null, phase: 1 };
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });

    return {
      success: true,
      data: verification,
      currentRole: user?.role,
      phase: verification.currentPhase,
    };
  }

  /**
   * Elevate user role after successful verification
   * Issues new JWT with elevated role and appropriate scopes
   */
  async elevateUserRole(userId: string, newRole: Role, trigger: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { role: newRole },
    });

    await this.prisma.userVerification.update({
      where: { userId },
      data: { currentPhase: 3 },
    });

    // Blacklist old tokens to force re-authentication with new role
    await this.tokenBlacklistService.blacklistAllUserTokens(userId);

    await this.createAuditTrail(userId, `ROLE_ELEVATED_TO_${newRole}`, 'SYSTEM', 'system', { trigger });

    return { success: true, newRole };
  }

  /**
   * Generate API Key for POS Sync machine (VERIFIED_POS_SYNC role)
   */
  async generatePosSyncApiKey(userId: string) {
    const { key, prefix } = generateApiKey();
    const keyHash = await hashToken(key);

    const apiKey = await this.prisma.apiKey.create({
      data: {
        userId,
        name: 'POS Sync Integration',
        keyHash,
        keyPrefix: prefix,
        scopes: JSON.stringify(['pos:sync:write', 'device:status:update']),
        isActive: true,
      },
    });

    return { success: true, data: { ...apiKey, plaintextKey: key } };
  }

  /**
   * Call MoR e-Tax validation API
   * Placeholder - implement actual MoR integration
   */
  private async callMorETaxValidation(tin: string): Promise<{
    valid: boolean;
    taxpayerName?: string;
    status?: string;
    rawResponse: any;
  }> {
    // TODO: Implement actual MoR e-Tax API call
    // const response = await fetch(`${this.config.get('MOR_ETAX_API_URL')}/validate/${tin}`, {
    //   headers: { 'Authorization': `Bearer ${this.config.get('MOR_API_KEY')}` }
    // });
    // return response.json();

    // Mock response for development
    const mockValid = tin.length === 10 && /^\d{10}$/.test(tin);
    return {
      valid: mockValid,
      taxpayerName: mockValid ? 'Verified Taxpayer Name' : undefined,
      status: mockValid ? 'ACTIVE' : 'INVALID',
      rawResponse: { tin, validatedAt: new Date().toISOString() },
    };
  }

  /**
   * Create audit trail entry
   */
  private async createAuditTrail(
    userVerificationId: string,
    action: string,
    actor: string,
    actorId: string,
    newState: any,
    previousState?: any
  ) {
    await this.prisma.verificationAuditTrail.create({
      data: {
        userVerificationId,
        action,
        actor,
        actorId,
        previousState: previousState ? JSON.stringify(previousState) : null,
        newState: JSON.stringify(newState),
        integrityHash: uuidv4(), // In production, use proper HMAC with secret
      },
    });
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
      throw new ConflictException(
        `Account is locked. Password reset is not allowed. Try again in ${Math.ceil(remainingSeconds / 60)} minutes.`,
      );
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

    // Enforce refresh-token verification against JWT_REFRESH_SECRET.
    // A stolen or tampered refresh token must never silently succeed —
    // if verification fails we reject the request immediately.
    if (oldRefreshToken) {
      const refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET');
      try {
        this.jwtService.verify(oldRefreshToken, { secret: refreshSecret });
        // Token is valid — blacklist it to enforce single-use rotation.
        await this.tokenBlacklistService.blacklistToken(oldRefreshToken, userId);
      } catch {
        // Invalid, expired, or tampered refresh token — deny the rotation.
        throw new UnauthorizedException('Refresh token is invalid or has expired. Please log in again.');
      }
    }

    const jti = generateSecureToken(16);
    const payload: { email: string; sub: string; role: string; jti: string; companyId: string | null } = {
      email: user.email ?? '',
      sub: user.id,
      role: user.role,
      jti,
      companyId: (await this.prisma.employee.findFirst({
        where: { userId: user.id },
        select: { companyId: true },
      }))?.companyId || null,
    };
    return {
      access_token: this.jwtService.sign(payload),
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

  /**
   * Store or update the FCM push token for a user.
   */
  async saveFcmToken(userId: string, token: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { fcmToken: token },
    });
  }

  async listUsers(params: { page?: number; limit?: number; search?: string; companyId?: string }): Promise<{ data: any[]; total: number }> {
    const { page = 1, limit = 25, search, companyId } = params;
    const where: any = {};
    const conditions: any[] = [];

    if (search) {
      conditions.push({
        OR: [
          { username: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    if (companyId) {
      conditions.push({
        OR: [
          { companyId },
          { employee: { some: { companyId } } },
        ],
      });
    }

    if (conditions.length > 0) {
      where.AND = conditions;
    }
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          username: true,
          email: true,
          role: true,
          companyId: true,
          isActive: true,
          lastLoginAt: true,
          failedLoginAttempts: true,
          lockedUntil: true,
          createdAt: true,
          userRoles: { include: { role: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    const now = new Date();
    return {
      data: data.map(u => ({
        ...u,
        isLocked: (u.failedLoginAttempts ?? 0) >= 5 || (u.lockedUntil ? new Date(u.lockedUntil) > now : false),
      })),
      total,
    };
  }

  async updateUser(
    id: string,
    data: { username?: string; email?: string; role?: string; isActive?: boolean; isLocked?: boolean; companyId?: string },
    actor?: { userId?: string; role?: string; companyId?: string | null },
  ): Promise<any> {
    // Role and tenant are privilege/isolation boundaries, so they are validated
    // before the payload is assembled rather than trusted from the request body.
    const canonicalRole = this.assertRoleAssignmentAllowed(id, data.role, actor);
    this.assertTenantTransferAllowed(data.companyId, actor);

    const updateData: any = {
      ...(data.username !== undefined ? { username: data.username } : {}),
      ...(data.email !== undefined ? { email: data.email } : {}),
      ...(canonicalRole !== undefined ? { role: canonicalRole } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.companyId !== undefined ? { companyId: data.companyId } : {}),
    };
    if (data.isLocked !== undefined) {
      updateData.failedLoginAttempts = data.isLocked ? 5 : 0;
      updateData.lockedUntil = data.isLocked ? new Date(Date.now() + 15 * 60 * 1000) : null;
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        companyId: true,
        isActive: true,
        lastLoginAt: true,
        failedLoginAttempts: true,
        lockedUntil: true,
        createdAt: true,
        userRoles: { include: { role: true } },
      },
    });
    const isLocked = (user.failedLoginAttempts ?? 0) >= 5 || (user.lockedUntil ? new Date(user.lockedUntil) > new Date() : false);
    return { ...user, isLocked };
  }

  /**
   * Role assignment is a privilege-escalation control point.
   *
   * `role` arrives as a free-form string from the request body, so without this
   * check any holder of `users:write` (which includes the tenant-scoped ADMIN
   * role) could set a user to SPURADMIN and thereby opt out of every guard.
   *
   * Two rules are enforced here:
   *  1. The value must be a canonical role. Anything else would either be
   *     rejected by the database enum or silently create an unprivileged user,
   *     and the legacy lowercase `ovds` value is normalised to `OVDS`.
   *  2. Assigning a super-user role, or re-roling anybody at all, requires the
   *     actor to already be a super-user. Tenant administrators may therefore
   *     never mint platform administrators, nor promote themselves.
   *
   * @returns the canonical role to persist, or `undefined` when unchanged.
   */
  private assertRoleAssignmentAllowed(
    targetUserId: string,
    nextRole: string | undefined,
    actor?: { userId?: string; role?: string },
  ): string | undefined {
    if (nextRole === undefined) return undefined;

    const canonical = ALL_ROLES.find((role) => role === nextRole.toUpperCase());
    if (!canonical) {
      throw new BadRequestException(`Unknown role "${nextRole}". Expected one of: ${ALL_ROLES.join(', ')}`);
    }

    if (isSuperUser(actor?.role ?? '')) return canonical;

    if (SUPER_USER_ROLES.includes(canonical as Role)) {
      throw new ForbiddenException('Only a super-user can assign a super-user role');
    }

    if (!actor?.userId || actor.userId !== targetUserId) {
      throw new ForbiddenException('Only a super-user can change another user role');
    }

    // Self-service may only ever be a demotion, never a promotion.
    if (this.roleRank(canonical) >= this.roleRank(this.actorRole(actor))) {
      throw new ForbiddenException('You cannot assign yourself a role equal to or above your own');
    }

    return canonical;
  }

  private actorRole(actor: { role?: string }): string {
    return (actor.role ?? '').toUpperCase();
  }

  /**
   * Higher is more privileged. Super-users rank above every product role so that
   * the self-service demotion check can never be satisfied by a super-user.
   */
  private roleRank(role: string): number {
    if (isSuperUser(role)) return Number.MAX_SAFE_INTEGER;
    const index = ROLE_HIERARCHY_ORDER.indexOf(role);
    return index === -1 ? -1 : index;
  }

  /**
   * A user row carries its owning tenant. Moving a user between tenants is a
   * tenant-boundary change, not a profile edit: only a super-user may do it. For
   * a tenant-scoped actor the value must match their own tenant, which makes the
   * request a no-op rather than an escape.
   */
  private assertTenantTransferAllowed(nextCompanyId: string | undefined, actor?: { role?: string; companyId?: string | null }): void {
    if (nextCompanyId === undefined) return;
    if (isSuperUser(actor?.role ?? '')) return;
    if (actor?.companyId && nextCompanyId === actor.companyId) return;

    throw new ForbiddenException('Only a super-user can move a user to a different tenant');
  }

  async deleteUser(id: string): Promise<{ success: boolean }> {
    await this.prisma.user.delete({ where: { id } });
    return { success: true };
  }

  async resetUserPassword(id: string, newPassword: string): Promise<{ success: boolean }> {
    const hashed = await bcrypt.hash(newPassword, BCryptSaltRounds);
    await this.prisma.user.update({
      where: { id },
      data: { password: hashed },
    });
    await this.tokenBlacklistService.blacklistAllUserTokens(id);
    return { success: true };
  }

  async assignUserRoles(userId: string, roleIds: string[]): Promise<{ success: boolean }> {
    await this.prisma.userRole.deleteMany({ where: { userId } });
    if (roleIds.length > 0) {
      await this.prisma.userRole.createMany({
        data: roleIds.map(roleId => ({ userId, roleId })),
        skipDuplicates: true,
      });
    }
    return { success: true };
  }

  async getUserRoles(userId: string): Promise<any[]> {
    const userRoles = await this.prisma.userRole.findMany({
      where: { userId },
      include: { role: true },
    });
    return userRoles.map(ur => ({
      id: ur.role.id,
      name: ur.role.name,
      description: ur.role.description,
      isSystem: ur.role.isSystem,
      apiAccess: ur.role.apiAccess,
    }));
  }

  /**
   * GET /auth/me — returns the full profile for the currently-authenticated
   * user, resolving the latest role and companyId from the database so the
   * frontend always receives up-to-date values even after an admin role change.
   *
   * Shape mirrors the AuthUser interface expected by AuthContext.tsx.
   */
  async getMe(userId: string): Promise<{
    id: string;
    username: string;
    email: string;
    role: string;
    companyId: string | null;
    isActive: boolean;
    lastLoginAt?: string | null;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        companyId: true,
        isActive: true,
        lastLoginAt: true,
      },
    });

    if (!user) throw new NotFoundException('User not found');

    // Resolve companyId: user's own FK first, then employee record fallback.
    let resolvedCompanyId = user.companyId ?? null;
    if (!resolvedCompanyId) {
      const emp = await this.prisma.employee.findFirst({
        where: { userId },
        select: { companyId: true },
      });
      resolvedCompanyId = emp?.companyId ?? null;
    }

    return {
      id: user.id,
      username: user.username,
      email: user.email ?? '',
      role: user.role as string,
      companyId: resolvedCompanyId,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    };
  }
}
