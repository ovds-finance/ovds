import { Injectable, NestInterceptor, ExecutionContext, CallHandler, ForbiddenException } from '@nestjs/common';
import { TENANT_CONTEXT, type RequestContext } from '@ovds/database';
import { isSuperUser } from '@ovds/shared';
import { Observable } from 'rxjs';

import { isCompanyMember } from './company-membership.util';
import { PrismaService } from './prisma.service';

/**
 * TenantContextInterceptor — resolves the active company for the request
 * and stamps it into TENANT_CONTEXT (AsyncLocalStorage).
 *
 * Resolution:
 *  1. `x-company-id` header:
 *     - super-admins may target any company;
 *     - the JWT primary company (user.companyId) always matches;
 *     - G1: any other company the user belongs to (company_user row);
 *     - otherwise, when the JWT has a primary company → 403 cross-tenant.
 *  2. No header → JWT companyId.
 *
 * G4: a resolved tenant whose Company.isActive = false is rejected (403)
 * for non-super-admins. Pre-migration DBs (P2022 column missing) skip the
 * check; documented deploy order is migration first, then this code.
 *
 * Membership/enabled lookups are cached for 30s (disabled companies are
 * never cached, so disabling takes effect immediately); company/member
 * writes call invalidateTenantCache() to drop entries early.
 */
const TENANT_CACHE_TTL_MS = 30_000;
const enabledCache = new Map<string, number>(); // companyId -> expiresAt (enabled only)
const memberCache = new Map<string, { value: boolean; expires: number }>(); // "userId:companyId" -> result

/** Drop cached tenant checks. Call after company enable/disable or membership changes. */
export function invalidateTenantCache(companyId?: string, userId?: string): void {
  if (companyId) enabledCache.delete(companyId);
  for (const key of [...memberCache.keys()]) {
    const [u, c] = key.split(':');
    if ((!companyId || c === companyId) && (!userId || u === userId)) memberCache.delete(key);
  }
  if (!companyId && !userId) {
    enabledCache.clear();
    memberCache.clear();
  }
}
@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  private async isMember(userId: string, companyId: string): Promise<boolean> {
    const key = `${userId}:${companyId}`;
    const hit = memberCache.get(key);
    if (hit && hit.expires > Date.now()) return hit.value;
    const value = await isCompanyMember(this.prisma, userId, companyId);
    memberCache.set(key, { value, expires: Date.now() + TENANT_CACHE_TTL_MS });
    return value;
  }

  private async assertCompanyEnabled(companyId: string): Promise<void> {
    const hit = enabledCache.get(companyId);
    if (hit && hit > Date.now()) return; // known enabled within TTL
    try {
      const company = await this.prisma.company.findUnique({
        where: { id: companyId },
        select: { isActive: true },
      });
      if (company && !company.isActive) {
        throw new ForbiddenException(
          'Company is disabled. Contact your administrator or platform support.',
        );
      }
      // Cache enabled=true only; disabled re-checks every request so a
      // disable lands immediately (enable/disable endpoints also invalidate).
      if (company) enabledCache.set(companyId, Date.now() + TENANT_CACHE_TTL_MS);
    } catch (err: any) {
      if (err instanceof ForbiddenException) throw err;
      if (err?.code === 'P2022') return; // isActive column not migrated yet
      throw err;
    }
  }

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    const headerCompanyId =
      (request.headers?.['x-company-id'] as string | undefined)?.trim() || null;

    let resolvedCompanyId: string | null = null;

    if (headerCompanyId) {
      const role: string = (user?.role ?? '').toUpperCase();
      const isSuper = isSuperUser(role as any);

      if (isSuper) {
        resolvedCompanyId = headerCompanyId;
      } else if (user?.companyId && headerCompanyId === user.companyId) {
        resolvedCompanyId = headerCompanyId;
      } else if (user?.userId && (await this.isMember(user.userId, headerCompanyId))) {
        resolvedCompanyId = headerCompanyId;
      } else if (user?.companyId && headerCompanyId !== user.companyId) {
        throw new ForbiddenException(
          'Cross-tenant access denied: x-company-id does not match your JWT tenant.',
        );
      } else {
        // Authenticated user with no primary company and no membership for
        // the requested company: reject instead of falling through to a
        // null (unscoped) tenant context.
        if (user) {
          throw new ForbiddenException(
            'Cross-tenant access denied: x-company-id does not match your tenant or memberships.',
          );
        }
        resolvedCompanyId = null;
      }
    } else {
      resolvedCompanyId = user?.companyId || null;
    }

    const role: string = (user?.role ?? '').toUpperCase();
    if (resolvedCompanyId && !isSuperUser(role as any)) {
      await this.assertCompanyEnabled(resolvedCompanyId);
    }

    const ctx: RequestContext = {
      companyId: resolvedCompanyId,
      userId: user?.userId || null,
      role: user?.role || null,
    };

    return TENANT_CONTEXT.run(ctx, () => next.handle());
  }
}

export function getTenantContext(): RequestContext | undefined {
  return TENANT_CONTEXT.getStore();
}
