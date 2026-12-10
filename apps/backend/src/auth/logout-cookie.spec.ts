import { describe, expect, it, vi } from 'vitest';

import { AuthController } from './auth.controller';

function mockRes() {
  const cleared: Array<[string, Record<string, unknown>]> = [];
  const res: any = {
    cleared,
    clearCookie: (name: string, opts: Record<string, unknown>) => cleared.push([name, opts]),
    status: () => res,
    json: () => res,
  };
  return res;
}

describe('AuthController.logout session invalidation', () => {
  const make = () => {
    const authService: any = { blacklistToken: vi.fn(async () => undefined) };
    return { controller: new AuthController(authService), authService };
  };

  it('revokes the Bearer access token and the refresh cookie token', async () => {
    const { controller, authService } = make();
    const res = mockRes();
    await controller.logout(
      { headers: { authorization: 'Bearer bearer-tok' }, cookies: { refresh_token: 'refresh-tok' } } as never,
      res,
    );
    expect(authService.blacklistToken).toHaveBeenCalledWith('bearer-tok');
    expect(authService.blacklistToken).toHaveBeenCalledWith('refresh-tok');
  });

  it('revokes the access token when the client authenticated by cookie only', async () => {
    const { controller, authService } = make();
    const res = mockRes();
    await controller.logout(
      { headers: {}, cookies: { access_token: 'cookie-tok' } } as never,
      res,
    );
    expect(authService.blacklistToken).toHaveBeenCalledWith('cookie-tok');
  });

  it('clears cookies at the exact paths they were set with', async () => {
    const { controller } = make();
    const res = mockRes();
    await controller.logout({ headers: {}, cookies: {} } as never, res);
    expect(res.cleared).toEqual([
      ['access_token', expect.objectContaining({ path: '/api' })],
      ['refresh_token', expect.objectContaining({ path: '/api/auth/refresh' })],
      ['csrf_token', expect.objectContaining({ path: '/' })],
    ]);
  });
});
