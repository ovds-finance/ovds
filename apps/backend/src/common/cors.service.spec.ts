import { describe, expect, it, vi } from 'vitest';

import { CorsService } from './cors.service';

const config = (values: Record<string, string>) =>
  ({ get: (key: string, fallback?: string) => values[key] ?? fallback }) as never;

describe('CorsService', () => {
  it('defaults development origins to the local app ports instead of an empty allowlist', () => {
    const svc = new CorsService(config({ NODE_ENV: 'development', CORS_ORIGIN: '' }));
    const origin = svc.getCorsConfig().origin;
    expect(origin).toContain('http://localhost:5174');
    expect(origin).toContain('http://localhost:4200');
  });

  it('allows the csrf/company headers browsers send', () => {
    const svc = new CorsService(config({ NODE_ENV: 'production', CORS_ORIGIN: 'https://ovds.io' }));
    expect(svc.getCorsConfig().allowedHeaders).toContain('x-xsrf-token');
    expect(svc.getCorsConfig().allowedHeaders).toContain('x-company-id');
  });

  it('honours the legacy ALLOWED_DOMAINS env in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ALLOWED_DOMAINS', 'https://legacy.example');
    try {
      const svc = new CorsService(config({ NODE_ENV: 'production', CORS_ORIGIN: '' }));
      expect(svc.getCorsConfig().origin).toContain('https://legacy.example');
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
