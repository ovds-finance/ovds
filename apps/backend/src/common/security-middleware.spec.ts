import { afterEach, describe, expect, it, vi } from 'vitest';

import { CsrfProtectionMiddleware } from './csrf-protection.middleware';
import { SanitizeInputMiddleware } from './sanitize-input.middleware';
import { SecurityHeadersMiddleware } from './security-headers.middleware';

const config = { get: (_key: string, fallback?: unknown) => fallback } as never;

function mockRes() {
  const headers = new Map<string, string>();
  const cookies: Array<[string, string, Record<string, unknown>]> = [];
  const res: any = {
    locals: {},
    headers,
    cookies,
    statusCode: undefined as number | undefined,
    body: undefined as unknown,
    setHeader: (k: string, v: string) => headers.set(k.toLowerCase(), v),
    removeHeader: (k: string) => headers.delete(k.toLowerCase()),
    cookie: (name: string, value: string, opts: Record<string, unknown>) => cookies.push([name, value, opts]),
    status: (code: number) => {
      res.statusCode = code;
      return res;
    },
    json: (body: unknown) => {
      res.body = body;
      return res;
    },
  };
  return res;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('SecurityHeadersMiddleware (ZAP passive-scan headers)', () => {
  const run = (path = '/api/health/live') => {
    const mw = new SecurityHeadersMiddleware(config);
    const res = mockRes();
    const next = vi.fn();
    mw.use({ path, originalUrl: path, headers: {} } as never, res, next);
    expect(next).toHaveBeenCalledTimes(1);
    return res;
  };

  it('sets CSP, anti-clickjacking, nosniff, referrer and permissions policies', () => {
    const res = run();
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('referrer-policy')).toBeDefined();
    expect(res.headers.get('permissions-policy')).toContain('camera=()');
    expect(res.headers.get('cross-origin-resource-policy')).toBeDefined();
  });

  it('sends HSTS on deployed environments but not on local http development', () => {
    vi.stubEnv('NODE_ENV', 'staging');
    expect(run().headers.get('strict-transport-security')).toContain('max-age=63072000');

    vi.stubEnv('NODE_ENV', 'development');
    expect(run().headers.get('strict-transport-security')).toBeUndefined();
  });

  it('marks sensitive API paths no-store', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const res = run('/api/auth/login');
    expect(res.headers.get('cache-control')).toContain('no-store');
  });
});

describe('CsrfProtectionMiddleware', () => {
  const mw = new CsrfProtectionMiddleware();
  const run = (req: Record<string, unknown>) => {
    const res = mockRes();
    const next = vi.fn();
    mw.use(req as never, res, next);
    return { res, next };
  };

  it('exempts the login path even with stale access_token + csrf_token cookies (req.path)', () => {
    const { next } = run({
      method: 'POST',
      path: '/api/auth/login',
      cookies: { access_token: 'stale-tok', csrf_token: 'stale-csrf' },
      headers: {},
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('exempts the login path via originalUrl fallback (proxy may strip prefix)', () => {
    const { next } = run({
      method: 'POST',
      path: '/auth/login',
      originalUrl: '/api/auth/login',
      cookies: { access_token: 'stale-tok', csrf_token: 'stale-csrf' },
      headers: {},
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('rejects a cookie-authenticated POST without a matching token', () => {
    const { res, next } = run({
      method: 'POST',
      path: '/api/settings',
      cookies: { access_token: 'a', csrf_token: 'tok' },
      headers: {},
    });
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe('Invalid CSRF token');
  });

  it('allows a cookie-authenticated POST with the matching header token', () => {
    const { next } = run({
      method: 'POST',
      path: '/api/settings',
      cookies: { access_token: 'a', csrf_token: 'tok' },
      headers: { 'x-xsrf-token': 'tok' },
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('exempts Bearer-only clients (no access_token cookie)', () => {
    const { next } = run({
      method: 'POST',
      path: '/api/settings',
      cookies: { csrf_token: 'tok' },
      headers: { authorization: 'Bearer x' },
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('sets the csrf cookie Secure outside development/test', () => {
    vi.stubEnv('NODE_ENV', 'staging');
    const res = mockRes();
    CsrfProtectionMiddleware.setCsrfCookie(res);
    expect(res.cookies[0][2]).toMatchObject({ secure: true, sameSite: 'strict', httpOnly: false });

    vi.stubEnv('NODE_ENV', 'development');
    const devRes = mockRes();
    CsrfProtectionMiddleware.setCsrfCookie(devRes);
    expect(devRes.cookies[0][2]).toMatchObject({ secure: false });
  });
});

describe('SanitizeInputMiddleware', () => {
  const mw = new SanitizeInputMiddleware();

  it('rejects path traversal in the URL with a JSON 400 (no thrown HTML error)', () => {
    const res = mockRes();
    const next = vi.fn();
    mw.use({ url: '/api/files/../secret', path: '/api/files', query: {} } as never, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(400);
  });

  it('strips script tags, NoSQL operator keys and trims values', () => {
    const req: any = {
      url: '/api/x',
      path: '/api/x',
      query: {},
      body: { name: ' <script>alert(1)</script>Acme ', $where: '1' },
    };
    const res = mockRes();
    const next = vi.fn();
    mw.use(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(req.body).toEqual({ name: 'Acme' });
  });
});
