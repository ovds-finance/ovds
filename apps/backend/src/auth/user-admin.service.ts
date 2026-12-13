import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { BCryptSaltRounds } from '@ovds/shared';
import { Role, SUPER_USER_ROLES } from '@ovds/shared/types/roles';
import { isSuperUser } from '@ovds/shared';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../common/prisma.service';
import { TokenBlacklistService } from '../common/token-blacklist.service';

const ALL_ROLES: readonly string[] = Object.values(Role);

const ROLE_HIERARCHY_ORDER: readonly string[] = [
  'CLIENT', 'DATA_CLERK', 'EMPLOYEE', 'PARTNER', 'TAXPAYER', 'BANK_LIAISON',
  'SALES', 'PURCHASES', 'CRM', 'PROJECT_MANAGER', 'IFRS_OFFICER', 'HR',
  'SECURITY', 'COMPLIANCE', 'EXTERNAL_AUDITOR', 'AUDITOR', 'ACCOUNTING',
  'FINANCE', 'OVDS', 'MOR_COLLECTOR', 'DEVELOPER', 'POS_SYNC_MACHINE', 'ADMIN',
];

/**
 * User management operations extracted from AuthService.
 * Handles: listUsers, updateUser (with role/tenant guards), deleteUser,
 * resetUserPassword, assignUserRoles, getUserRoles, getMe, saveFcmToken.
 */
@Injectable()
export class UserAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenBlacklistService: TokenBlacklistService,
  ) {}

  async listUsers(params: { page?: number; limit?: number; search?: string; companyId?: string }): Promise<{ data: any[]; total: number }> {
    const { page = 1, limit = 25, search, companyId } = params;
    const conditions: any[] = [];
    if (search) {
      conditions.push({ OR: [
        { username: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ]});
    }
    if (companyId) {
      conditions.push({ OR: [{ companyId }, { employee: { some: { companyId } } }] });
    }
    const where: any = conditions.length > 0 ? { AND: conditions } : {};
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
        select: {
          id: true, username: true, email: true, role: true, companyId: true,
          isActive: true, lastLoginAt: true, failedLoginAttempts: true, lockedUntil: true,
          createdAt: true, userRoles: { include: { role: true } },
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
    const canonicalRole = this.assertRoleAssignmentAllowed(id, data.role, actor);
    this.assertTenantTransferAllowed(data.companyId, actor);

    const updateData: any = {
      ...(data.username  !== undefined ? { username: data.username }   : {}),
      ...(data.email     !== undefined ? { email: data.email }         : {}),
      ...(canonicalRole  !== undefined ? { role: canonicalRole }       : {}),
      ...(data.isActive  !== undefined ? { isActive: data.isActive }   : {}),
      ...(data.companyId !== undefined ? { companyId: data.companyId } : {}),
    };
    if (data.isLocked !== undefined) {
      updateData.failedLoginAttempts = data.isLocked ? 5 : 0;
      updateData.lockedUntil = data.isLocked ? new Date(Date.now() + 15 * 60 * 1000) : null;
    }

    const user = await this.prisma.user.update({
      where: { id }, data: updateData,
      select: {
        id: true, username: true, email: true, role: true, companyId: true,
        isActive: true, lastLoginAt: true, failedLoginAttempts: true, lockedUntil: true,
        createdAt: true, userRoles: { include: { role: true } },
      },
    });
    const isLocked = (user.failedLoginAttempts ?? 0) >= 5 || (user.lockedUntil ? new Date(user.lockedUntil) > new Date() : false);
    return { ...user, isLocked };
  }

  async deleteUser(id: string): Promise<{ success: boolean }> {
    await this.prisma.user.delete({ where: { id } });
    return { success: true };
  }

  async resetUserPassword(id: string, newPassword: string): Promise<{ success: boolean }> {
    const hashed = await bcrypt.hash(newPassword, BCryptSaltRounds);
    await this.prisma.user.update({ where: { id }, data: { password: hashed } });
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
      where: { userId }, include: { role: true },
    });
    return userRoles.map(ur => ({
      id: ur.role.id, name: ur.role.name, description: ur.role.description,
      isSystem: ur.role.isSystem, apiAccess: ur.role.apiAccess,
    }));
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, email: true, role: true, companyId: true, isActive: true, lastLoginAt: true },
    });
    if (!user) throw new NotFoundException('User not found');
    let resolvedCompanyId = user.companyId ?? null;
    if (!resolvedCompanyId) {
      const emp = await this.prisma.employee.findFirst({ where: { userId }, select: { companyId: true } });
      resolvedCompanyId = emp?.companyId ?? null;
    }
    return {
      id: user.id, username: user.username, email: user.email ?? '',
      role: user.role as string, companyId: resolvedCompanyId,
      isActive: user.isActive, lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    };
  }

  async saveFcmToken(userId: string, token: string): Promise<void> {
    await this.prisma.user.update({ where: { id: userId }, data: { fcmToken: token } });
  }

  // ── Private guards ─────────────────────────────────────────────────────────

  private assertRoleAssignmentAllowed(
    targetUserId: string,
    nextRole: string | undefined,
    actor?: { userId?: string; role?: string },
  ): string | undefined {
    if (nextRole === undefined) return undefined;
    const canonical = ALL_ROLES.find(role => role === nextRole.toUpperCase());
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
    if (this.roleRank(canonical) >= this.roleRank((actor.role ?? '').toUpperCase())) {
      throw new ForbiddenException('You cannot assign yourself a role equal to or above your own');
    }
    return canonical;
  }

  private assertTenantTransferAllowed(
    nextCompanyId: string | undefined,
    actor?: { role?: string; companyId?: string | null },
  ): void {
    if (nextCompanyId === undefined) return;
    if (isSuperUser(actor?.role ?? '')) return;
    if (actor?.companyId && nextCompanyId === actor.companyId) return;
    throw new ForbiddenException('Only a super-user can move a user to a different tenant');
  }

  private roleRank(role: string): number {
    if (isSuperUser(role)) return Number.MAX_SAFE_INTEGER;
    const index = ROLE_HIERARCHY_ORDER.indexOf(role);
    return index === -1 ? -1 : index;
  }
}
