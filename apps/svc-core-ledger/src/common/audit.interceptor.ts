import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor, Optional } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

import { PrismaService } from '../prisma/prisma.service';
import { TenantContext, getTenantContext, runWithTenant } from './tenant-context';

// Immutable audit trail (SKILL.md §5.2): every successful mutating request
// appends an AuditLog row with actor, tenant scope, correlation id, client
// ip/user-agent, and BEFORE/AFTER snapshots. BEFORE is read from the
// tenant-scoped client before the handler mutates (null for creates);
// AFTER is the response body. Ledger corrections are reversal entries,
// whose own request/response pair forms the trail. Audit writes and
// before-reads are best-effort: failures are logged, never thrown into
// the request path (the mutation already committed / has not run yet).
// Bound globally via APP_INTERCEPTOR in app.module.ts.

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const ENTITY_BY_SEGMENT: Record<string, string> = {
  documents: 'Document',
  banking: 'JournalEntry',
  reports: 'Report',
  health: 'Health',
};

// Prisma delegates readable for BEFORE snapshots (tenant-scoped client).
const DELEGATE_BY_ENTITY: Record<string, string> = {
  Document: 'document',
  JournalEntry: 'journalEntry',
};

interface AuditRequest {
  method?: string;
  url?: string;
  params?: Record<string, string | undefined>;
  headers?: Record<string, string | string[] | undefined>;
  ip?: string;
  tenantContext?: TenantContext;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(@Optional() private readonly prisma?: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<AuditRequest>();
    const source = next.handle();
    if (!this.prisma || !MUTATING.has(req.method ?? '')) {
      return source;
    }
    // next.handle() above synchronously runs downstream interceptors, so
    // TenantInterceptor has already stashed req.tenantContext. Issue the
    // BEFORE read now — the handler only executes on subscribe, after this
    // method returns — and let the tap await it when writing the audit row.
    const before = this.readBefore(req);
    return source.pipe(
      tap((response) => {
        void this.write(req, response, before).catch((err: unknown) => {
          this.logger.error(
            `audit write failed for ${req.method} ${req.url}`,
            err instanceof Error ? err.stack : String(err),
          );
        });
      }),
    );
  }

  private resolveEntity(req: AuditRequest): { entity: string; resource: string | undefined } {
    const segments = (req.url ?? '').split('?')[0].split('/').filter(Boolean);
    const resource = segments[0] === 'api' ? segments[2] : segments[0];
    return {
      entity: (resource && ENTITY_BY_SEGMENT[resource]) || 'Unknown',
      resource,
    };
  }

  private async readBefore(req: AuditRequest): Promise<unknown> {
    const ctx = req.tenantContext ?? getTenantContext();
    const { entity } = this.resolveEntity(req);
    const delegateName = DELEGATE_BY_ENTITY[entity];
    const entityId = req.params?.id;
    if (!ctx || !delegateName || !entityId || !this.prisma) {
      return null;
    }
    try {
      const row = await runWithTenant(ctx, async () => {
        const delegate = (this.prisma!.tenantClient as unknown as Record<string, { findFirst: (a: unknown) => Promise<unknown> }>)[delegateName];
        return delegate.findFirst({ where: { id: entityId } });
      });
      return row === null || row === undefined ? null : (JSON.parse(JSON.stringify(row)) as unknown);
    } catch (err) {
      this.logger.error(
        `audit BEFORE read failed for ${req.method} ${req.url}`,
        err instanceof Error ? err.stack : String(err),
      );
      return null;
    }
  }

  private async write(req: AuditRequest, response: unknown, before: Promise<unknown>): Promise<void> {
    const ctx = req.tenantContext ?? getTenantContext();
    if (!ctx) {
      return;
    }
    const { entity, resource } = this.resolveEntity(req);
    const bodyId =
      response !== null && typeof response === 'object' && 'id' in response &&
      typeof (response as { id?: unknown }).id === 'string'
        ? ((response as { id: string }).id as string)
        : null;
    const entityId = req.params?.id ?? bodyId;
    if (!resource || !entityId) {
      return;
    }
    const userAgent = req.headers?.['user-agent'];
    await this.prisma!.tenantClient.auditLog.create({
      data: {
        tenantId: ctx.tenantId,
        organizationUnitId: ctx.organizationUnitId,
        actorId: ctx.userId,
        correlationId: ctx.correlationId,
        entity,
        entityId,
        action: req.method ?? 'UNKNOWN',
        before: (await before) as never,
        after: JSON.parse(JSON.stringify(response ?? null)) as never,
        ipAddress: req.ip ?? null,
        userAgent: typeof userAgent === 'string' ? userAgent : null,
      },
    });
  }
}
