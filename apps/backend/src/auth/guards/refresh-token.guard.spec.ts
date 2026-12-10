import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { RefreshTokenGuard } from './refresh-token.guard';

const context = (req: unknown): never =>
  ({ switchToHttp: () => ({ getRequest: () => req }) }) as never;

describe('RefreshTokenGuard revocation', () => {
  it('rejects a revoked (logged-out) refresh token even when the signature is valid', async () => {
    const guard = new RefreshTokenGuard(
      { verify: () => ({ sub: 'u1', email: 'a@example.com', role: 'TAXPAYER' }) } as never,
      { get: () => 'secret' } as never,
      { isTokenBlacklisted: vi.fn(async () => true) } as never,
    );
    await expect(
      guard.canActivate(context({ cookies: { refresh_token: 'tok' }, headers: {} })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('accepts a nursery-valid, non-revoked refresh token', async () => {
    const guard = new RefreshTokenGuard(
      { verify: () => ({ sub: 'u1', email: 'a@example.com', role: 'TAXPAYER' }) } as never,
      { get: () => 'secret' } as never,
      { isTokenBlacklisted: vi.fn(async () => false) } as never,
    );
    await expect(
      guard.canActivate(context({ cookies: { refresh_token: 'tok' }, headers: {} })),
    ).resolves.toBe(true);
  });
});
