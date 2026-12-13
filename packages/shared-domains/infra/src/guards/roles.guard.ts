import { Injectable, CanActivate, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export const ROLES_KEY = 'roles';

export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

export interface RolesRequestUser {
  id: string;
  roles: string[];
  companyId?: string;
  tenantId?: string;
}

export function extractUserRoles(request: unknown): string[] {
  const req = request as { user?: { roles?: string[]; role?: string } };
  return req?.user?.roles ?? (req?.user?.role ? [req.user.role] : []);
}

/** Roles that bypass all role-based checks (full platform access). */
const SUPER_USER_ROLES = new Set(['SPURADMIN', 'SUPERADMIN']);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;
    const request = context.switchToHttp().getRequest();
    const roles = extractUserRoles(request);
    // SPURADMIN and SUPERADMIN bypass all role restrictions
    if (roles.some((r) => SUPER_USER_ROLES.has(r))) return true;
    return required.some((r) => roles.includes(r));
  }
}
