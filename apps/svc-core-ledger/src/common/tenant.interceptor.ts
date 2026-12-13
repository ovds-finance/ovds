import { Injectable, NestInterceptor, ExecutionContext, CallHandler, UnauthorizedException } from '@nestjs/common';
import Decimal from 'decimal.js';
import { Observable } from 'rxjs';

import { TenantContext, tenantStorage } from './tenant-context';

// Binds gateway-propagated tenant headers into AsyncLocalStorage for the whole
// request (SKILL.md §2.3). Header trust is only valid behind the API gateway /
// mTLS edge — this service must not be exposed directly to clients (README).
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      url?: string;
      user?: { id?: string; sub?: string; roles?: string[]; role?: string };
      tenantContext?: TenantContext;
    }>();
    if (req.url?.includes('/health')) {
      return next.handle();
    }
    const header = (name: string): string | null => {
      const value = req.headers[name];
      return typeof value === 'string' && value.length > 0 ? value : null;
    };

    const tenantId = header('x-tenant-id');
    const organizationUnitId = header('x-organization-unit-id');
    if (!tenantId || !organizationUnitId) {
      throw new UnauthorizedException('Tenant company context is missing.');
    }

    const rolesHeader = header('x-roles');
    const approvalLimitHeader = header('x-approval-limit');
    let approvalLimit: string | null = null;
    if (approvalLimitHeader) {
      try {
        approvalLimit = new Decimal(approvalLimitHeader).toFixed();
      } catch {
        approvalLimit = null;
      }
    }
    const ctx: TenantContext = {
      tenantId,
      organizationUnitId,
      userId: req.user?.id ?? req.user?.sub ?? header('x-user-id'),
      correlationId: header('x-correlation-id'),
      roles: [
        ...(req.user?.roles ?? []),
        ...(req.user?.role ? [req.user.role] : []),
        ...(rolesHeader ? rolesHeader.split(',').map((r) => r.trim()).filter(Boolean) : []),
      ],
      approvalLimit,
    };

    // Also stash on req: interceptors ordered outside this one run their
    // intercept() before ALS is bound, but handlers/taps downstream can
    // read req.tenantContext unconditionally (interceptors such as the
    // audit trail rely on this).
    req.tenantContext = ctx;

    return new Observable((subscriber) => {
      tenantStorage.run(ctx, () => {
        next.handle().subscribe(subscriber);
      });
    });
  }
}
