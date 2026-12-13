import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import Decimal from 'decimal.js';

import { getTenantContext } from './tenant-context';

// ABAC approval limits (SKILL.md §5.1): on endpoints decorated with
// @RequireApprovalLimit(field), the numeric body field must not exceed the
// caller's gateway-propagated approval limit (X-Approval-Limit header bound
// into the tenant context by TenantInterceptor). Guards run before
// TenantInterceptor binds ALS, so the limit is also read from the same
// header directly (mirrors RolesGuard). No limit granted = limit 0, i.e.
// any positive amount is denied. OWNER/ACCOUNTANT are not exempt here —
// the gateway is expected to propagate appropriate limits per actor; a
// missing/unparseable amount passes through to DTO validation to own it.
export const APPROVAL_LIMIT_KEY = 'approval_limit_field';
export const RequireApprovalLimit = (field = 'amount') => SetMetadata(APPROVAL_LIMIT_KEY, field);

@Injectable()
export class ApprovalLimitGuard implements CanActivate {
  private readonly reflector: Reflector;

  constructor(reflector?: Reflector) {
    // Same fallback as RolesGuard: stateless Reflector for transforms that
    // strip emitDecoratorMetadata in tests; dormant in tsc builds.
    this.reflector = reflector ?? new Reflector();
  }

  canActivate(context: ExecutionContext): boolean {
    const field = this.reflector.getAllAndOverride<string>(APPROVAL_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!field) {
      return true;
    }

    const req = context.switchToHttp().getRequest<{
      body?: Record<string, unknown>;
      headers?: Record<string, string | string[] | undefined>;
    }>();
    const rawAmount = req.body?.[field];
    let amount: Decimal;
    try {
      amount = new Decimal(typeof rawAmount === 'string' || typeof rawAmount === 'number' ? rawAmount : Number.NaN);
    } catch {
      return true;
    }
    if (amount.isNaN()) {
      return true;
    }

    const headerLimit = req.headers?.['x-approval-limit'];
    const limitRaw = getTenantContext()?.approvalLimit ?? (typeof headerLimit === 'string' ? headerLimit : null);
    let limit = new Decimal(0);
    if (limitRaw) {
      try {
        limit = new Decimal(limitRaw);
      } catch {
        limit = new Decimal(0);
      }
    }

    if (amount.gt(limit)) {
      throw new ForbiddenException(
        `Amount ${amount.toFixed(4)} exceeds the caller's approval limit ${limit.toFixed(4)}.`,
      );
    }
    return true;
  }
}
