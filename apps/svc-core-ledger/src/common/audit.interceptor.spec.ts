import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Observable, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { AuditInterceptor } from './audit.interceptor';
import { TenantContext } from './tenant-context';

const ctx: TenantContext = {
  tenantId: 'tenant-1',
  organizationUnitId: 'org-1',
  userId: 'user-1',
  correlationId: 'corr-1',
  roles: ['OWNER'],
};

function fakePrisma(create: ReturnType<typeof vi.fn>, beforeRow: unknown = { id: 'doc-1', status: 'DRAFT' }) {
  return {
    tenantClient: {
      auditLog: { create },
      document: { findFirst: vi.fn().mockResolvedValue(beforeRow) },
    },
  };
}

function contextFor(req: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function handlerOf(value: unknown): CallHandler {
  return { handle: () => of(value) as Observable<unknown> };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('AuditInterceptor', () => {
  it('writes an AFTER snapshot for a mutating request with a resolved entity id', async () => {
    const create = vi.fn().mockResolvedValue({});
    const interceptor = new AuditInterceptor(fakePrisma(create) as never);
    const req = {
      method: 'POST',
      url: '/api/v1/documents/doc-1/send',
      params: { id: 'doc-1' },
      headers: { 'user-agent': 'vitest' },
      ip: '127.0.0.1',
      tenantContext: ctx,
    };

    await new Promise<void>((resolve) => {
      interceptor.intercept(contextFor(req), handlerOf({ id: 'doc-1', status: 'SENT' })).subscribe(() => resolve());
    });
    await tick();

    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenantId: 'tenant-1',
        organizationUnitId: 'org-1',
        actorId: 'user-1',
        correlationId: 'corr-1',
        entity: 'Document',
        entityId: 'doc-1',
        action: 'POST',
        before: { id: 'doc-1', status: 'DRAFT' },
        after: { id: 'doc-1', status: 'SENT' },
        ipAddress: '127.0.0.1',
        userAgent: 'vitest',
      }),
    });
  });

  it('falls back to the response id when the route has no id param', async () => {
    const create = vi.fn().mockResolvedValue({});
    const interceptor = new AuditInterceptor(fakePrisma(create) as never);
    const req = { method: 'POST', url: '/documents', params: {}, headers: {}, tenantContext: ctx };

    await new Promise<void>((resolve) => {
      interceptor.intercept(contextFor(req), handlerOf({ id: 'doc-9' })).subscribe(() => resolve());
    });
    await tick();

    expect(create.mock.calls[0][0].data.entityId).toBe('doc-9');
    // Creates have no BEFORE snapshot.
    expect(create.mock.calls[0][0].data.before).toBeNull();
  });

  it('writes before: null when the BEFORE read fails, without blocking the mutation', async () => {
    const create = vi.fn().mockResolvedValue({});
    const prisma = fakePrisma(create) as unknown as { tenantClient: { document: { findFirst: ReturnType<typeof vi.fn> } } };
    prisma.tenantClient.document.findFirst.mockRejectedValue(new Error('read down'));
    const interceptor = new AuditInterceptor(prisma as never);
    const req = { method: 'POST', url: '/documents/doc-1/send', params: { id: 'doc-1' }, headers: {}, tenantContext: ctx };

    const value = await new Promise<unknown>((resolve) => {
      interceptor.intercept(contextFor(req), handlerOf({ id: 'doc-1', status: 'SENT' })).subscribe((v) => resolve(v));
    });
    await tick();

    expect(value).toEqual({ id: 'doc-1', status: 'SENT' });
    expect(create.mock.calls[0][0].data.before).toBeNull();
  });

  it('skips safe methods and writes without a tenant context', async () => {
    const create = vi.fn().mockResolvedValue({});
    const interceptor = new AuditInterceptor(fakePrisma(create) as never);

    await new Promise<void>((resolve) => {
      interceptor
        .intercept(contextFor({ method: 'GET', url: '/documents', params: { id: 'doc-1' }, tenantContext: ctx }), handlerOf({}))
        .subscribe(() => resolve());
    });
    await new Promise<void>((resolve) => {
      interceptor
        .intercept(contextFor({ method: 'POST', url: '/documents/doc-1/send', params: { id: 'doc-1' } }), handlerOf({ id: 'doc-1' }))
        .subscribe(() => resolve());
    });
    await tick();

    expect(create).not.toHaveBeenCalled();
  });

  it('never throws into the request path when the audit write fails', async () => {
    const create = vi.fn().mockRejectedValue(new Error('db down'));
    const interceptor = new AuditInterceptor(fakePrisma(create) as never);
    const req = { method: 'POST', url: '/documents/doc-1/send', params: { id: 'doc-1' }, headers: {}, tenantContext: ctx };

    const value = await new Promise<unknown>((resolve) => {
      interceptor.intercept(contextFor(req), handlerOf({ id: 'doc-1' })).subscribe((v) => resolve(v));
    });
    await tick();

    expect(value).toEqual({ id: 'doc-1' });
  });
});
