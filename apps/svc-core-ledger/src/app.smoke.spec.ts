 import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { SvcCoreLedgerModule } from './app.module';
import { ProblemDetailsFilter } from './common/problem-details.filter';
import { PrismaService } from './prisma/prisma.service';

// Bootstrap smoke test: real Nest module graph (controllers, guards,
// interceptors, ScheduleModule + crons) with only persistence faked.
// PrismaService is overridden so no live PostgreSQL/adapter is needed.
describe('svc-core-ledger bootstrap', () => {
  let app: INestApplication;

  const txClient = {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(txClient),
    document: { findFirst: async () => null },
    recurringSchedule: { findMany: async () => [] },
  };

  const fakePrisma = {
    onModuleInit: async () => undefined,
    onModuleDestroy: async () => undefined,
    tenantClient: txClient,
    runInTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(txClient),
  };

  beforeAll(async () => {
    delete process.env.KAFKA_BROKERS;
    const moduleRef = await Test.createTestingModule({ imports: [SvcCoreLedgerModule] })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new ProblemDetailsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves GET /api/v1/health without tenant context', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', service: 'svc-core-ledger' });
  });

  it('rejects tenant-scoped routes without gateway tenant headers as RFC 7807 401', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/documents/doc-1/send')
      .set('x-roles', 'OWNER');

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ status: 401, title: 'UNAUTHORIZED' });
    expect(res.body.type).toContain('problems/401');
  });

  it('rejects missing roles with 403 before touching tenant data', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/documents/doc-1/send')
      .set('x-tenant-id', 'tenant-1')
      .set('x-organization-unit-id', 'org-1');

    expect(res.status).toBe(403);
    expect(res.body.type).toContain('problems/403');
  });
});
