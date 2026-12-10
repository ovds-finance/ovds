import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { TENANT_CONTEXT } from '@ovds/database';
import { isSuperUser } from '@ovds/shared';

/**
 * Resolves the active company for the current request.
 *
 * Priority:
 *  1. TENANT_CONTEXT (AsyncLocalStorage) — already validated by
 *     TenantContextInterceptor against the JWT tenant / super-admin role.
 *  2. `x-company-id` header — honoured only for super-admins, mirroring
 *     TenantContextInterceptor (normal users may not cross tenants).
 *  3. JWT `user.companyId` — legacy single-company fallback.
 */
export const CompanyId = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): string | null => {
    const request = ctx.switchToHttp().getRequest();

    const store = TENANT_CONTEXT.getStore();
    if (store?.companyId) return store.companyId;

    const headerCompanyId =
      (request.headers?.['x-company-id'] as string | undefined)?.trim() || null;
    const role: string = (request.user?.role ?? '').toUpperCase();
    if (headerCompanyId && isSuperUser(role as any)) return headerCompanyId;

    return request.user?.companyId || null;
  },
);
