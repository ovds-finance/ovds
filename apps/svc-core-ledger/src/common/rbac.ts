import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { getTenantContext } from './tenant-context';

export const CompanyRole = {
  OWNER: 'OWNER',
  ACCOUNTANT: 'ACCOUNTANT',
  BOOKKEEPER: 'BOOKKEEPER',
  VIEWER: 'VIEWER',
} as const;

export type CompanyRoleValue = (typeof CompanyRole)[keyof typeof CompanyRole];

export const ROLES_KEY = 'company_roles';
export const RequireRoles = (...roles: CompanyRoleValue[]) => SetMetadata(ROLES_KEY, roles);

// RBAC permission matrix (Akaunting blueprint): VIEWER read-only; BOOKKEEPER
// drafts + payments; ACCOUNTANT/OWNER approve, void, and own the chart.
@Injectable()
export class RolesGuard implements CanActivate {
  private readonly reflector: Reflector;

  constructor(reflector?: Reflector) {
    // Reflector is stateless; the fallback covers test transforms that strip
    // emitDecoratorMetadata (vitest/esbuild). In production builds (tsc) Nest
    // always resolves the real Reflector and this branch is dormant.
    this.reflector = reflector ?? new Reflector();
  }

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<CompanyRoleValue[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<{
      user?: { role?: string; roles?: string[] };
      headers?: Record<string, string | string[] | undefined>;
    }>();
    // Nest runs guards BEFORE interceptors, so the ALS context bound by
    // TenantInterceptor is not populated yet at guard time. Fall back to the
    // same gateway-propagated headers the interceptor consumes (x-roles),
    // plus any authenticated req.user a future JWT guard attaches.
    const headerRoles = req.headers?.['x-roles'];
    const ctxRoles = getTenantContext()?.roles ?? [];
    const userRoles = [
      ...ctxRoles,
      ...(req.user?.roles ?? []),
      ...(req.user?.role ? [req.user.role] : []),
      ...(typeof headerRoles === 'string' ? headerRoles.split(',').map((r) => r.trim()).filter(Boolean) : []),
    ];

    if (!userRoles.some((role) => required.includes(role as CompanyRoleValue))) {
      throw new ForbiddenException(`Action requires one of the following roles: ${required.join(', ')}`);
    }
    return true;
  }
}
