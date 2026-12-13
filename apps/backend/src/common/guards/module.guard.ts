import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TENANT_CONTEXT } from '@ovds/database';
import { isSuperUser } from '@ovds/shared';

import { resolveGuardCompanyId } from '../company-membership.util';
import { REQUIRED_MODULE_KEY } from '../decorators/require-module.decorator';
import { PrismaService } from '../prisma.service';

/**
 * ModuleGuard — generic per-company module enforcement (Akaunting-style
 * "Apps must be enabled for this company" check).
 *
 * - No `@RequireModule()` metadata → allow (core routes).
 * - Super-admins → allow (platform operators manage any tenant).
 * - Otherwise the active company (TENANT_CONTEXT → x-company-id → JWT)
 *   must have a `CompanyModule` row with `isEnabled = true`.
 * - **No `CompanyModule` row at all → allow (migration path).** Companies
 *   created before module bootstrapping existed have no entitlement rows;
 *   fail-open keeps them working until the operator runs
 *   `scripts/backfill-module-entitlements.mjs` (which creates enabled rows
 *   and thereby closes the gate). New companies always get rows from
 *   `seedDefaultModules` (non-core disabled), so they stay gated.
 *   Missing-row hits are warn-logged (throttled per company+module);
 *   set `MODULE_GUARD_STRICT=true` to treat a missing row as disabled
 *   once backfill has run everywhere.
 *
 * Rollout is opt-in per controller: add `@UseGuards(..., ModuleGuard)`
 * plus `@RequireModule('<moduleKey>')`. Register this guard as a
 * provider (CommonModule already does) so Nest can inject PrismaService.
 */
@Injectable()
export class ModuleGuard implements CanActivate {
  private readonly logger = new Logger(ModuleGuard.name);
  private static readonly missingRowWarnAt = new Map<string, number>();

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string | string[]>(
      REQUIRED_MODULE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required) return true;

    const request = context.switchToHttp().getRequest();
    const role: string = (request.user?.role ?? '').toUpperCase();
    if (isSuperUser(role as any)) return true;

    const store = TENANT_CONTEXT.getStore();
    // Guards run before interceptors, so TENANT_CONTEXT is normally empty
    // here; resolveGuardCompanyId applies the same membership validation
    // as the interceptor (see common/company-membership.ts).
    const companyId =
      store?.companyId || (await resolveGuardCompanyId(this.prisma, request));

    if (!companyId) {
      throw new ForbiddenException(
        'x-company-id header (or JWT company) is required for module-protected routes.',
      );
    }

    const aliases = Array.isArray(required) ? required : [required];
    for (const alias of aliases) {
      const row = await this.prisma.companyModule.findFirst({
        where: { companyId, moduleKey: alias },
        select: { isEnabled: true },
      });
      // Migration path: legacy companies without entitlement rows stay
      // open until backfilled (see class JSDoc) — unless strict mode is
      // on, in which case a missing row is treated as disabled.
      if (!row) {
        if (process.env.MODULE_GUARD_STRICT === 'true') {
          throw new ForbiddenException(
            `Module "${alias}" is not enabled for this company. Enable it via POST /api/system/modules/toggle or the App Store.`,
          );
        }
        const warnKey = `${companyId}:${alias}`;
        const now = Date.now();
        if (now - (ModuleGuard.missingRowWarnAt.get(warnKey) ?? 0) > 60_000) {
          ModuleGuard.missingRowWarnAt.set(warnKey, now);
          this.logger.warn(
            `No CompanyModule row for company ${companyId} module "${alias}" — allowing (legacy fail-open). Run scripts/backfill-module-entitlements.mjs to close the gate.`,
          );
        }
        continue;
      }
      if (!row.isEnabled) {
        throw new ForbiddenException(
          `Module "${alias}" is not enabled for this company. Enable it via POST /api/system/modules/toggle or the App Store.`,
        );
      }
    }
    return true;
  }
}
