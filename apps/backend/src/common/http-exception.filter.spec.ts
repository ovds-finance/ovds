import { BadRequestException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PrecisionValidationFilter } from './filters/precision-validation.filter';
import { HttpExceptionFilter } from './http-exception.filter';

function run(filter: { catch: (e: unknown, h: never) => void }, exception: unknown) {
  const res: any = {
    statusCode: undefined as number | undefined,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
  };
  const host: never = {
    switchToHttp: () => ({
      getResponse: () => res,
      getRequest: () => ({ url: '/api/x', method: 'GET', path: '/api/x' }),
    }),
  } as never;
  filter.catch(exception, host);
  return res;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('HttpExceptionFilter error disclosure', () => {
  const filter = new HttpExceptionFilter();

  it('never exposes stack traces or raw messages on 500s, even in staging', () => {
    vi.stubEnv('NODE_ENV', 'staging');
    const res = run(filter, new Error('connect failed mysql://root@10.0.0.5:3306/usc table user'));
    expect(res.statusCode).toBe(500);
    expect(res.body.message).not.toContain('10.0.0.5');
    expect(res.body.message).not.toContain('mysql');
    expect(res.body).not.toHaveProperty('stack');
    expect(res.body).not.toHaveProperty('error');
  });

  it('maps Prisma unique-constraint errors to a generic 409', () => {
    const err = Object.assign(new Error('Unique constraint failed on the fields: (email)'), { code: 'P2002' });
    const res = run(filter, err);
    expect(res.statusCode).toBe(409);
    expect(res.body.message).toBe('A record with this value already exists.');
    expect(res.body).not.toHaveProperty('stack');
  });

  it('keeps client-facing validation errors intact', () => {
    const res = run(filter, new BadRequestException(['email is required', 'password too short']));
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe('email is required');
    expect(res.body.errors).toEqual(['email is required', 'password too short']);
  });
});

describe('PrecisionValidationFilter error disclosure', () => {
  const filter = new PrecisionValidationFilter();

  it('does not leak the raw precision error detail', () => {
    const res = run(filter, new Error('Decimal overflow for column total at row 42'));
    expect(res.statusCode).toBe(422);
    expect(res.body.message).toBe('Decimal precision validation failed');
    expect(res.body).not.toHaveProperty('detail');
    expect(JSON.stringify(res.body)).not.toContain('row 42');
  });

  it('sanitizes unhandled 500s instead of passing the raw response through', () => {
    const res = run(filter, new Error('boom at /srv/app/secret.ts:10'));
    expect(res.statusCode).toBe(500);
    expect(res.body.message).toBe('Internal server error');
    expect(JSON.stringify(res.body)).not.toContain('/srv/app');
  });
});
