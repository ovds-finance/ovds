import { ForbiddenException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ModuleGuard } from './module.guard';

describe('ModuleGuard', () => {
  let guard: ModuleGuard;

  const mockReflector = {
    getAllAndOverride: vi.fn(),
  };

  const mockPrisma = {
    companyModule: {
      findFirst: vi.fn(),
    },
    companyUser: {
      findFirst: vi.fn(),
    },
  };

  const createContext = (request: Record<string, any>) =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => (() => {}),
      getClass: () => class {},
    }) as any;

  const adminRequest = (overrides: Record<string, any> = {}) => ({
    headers: {},
    user: { role: 'ADMIN', userId: 'u1', companyId: 'company-1' },
    ...overrides,
  });

  beforeEach(() => {
    guard = new ModuleGuard(mockReflector as any, mockPrisma as any);
    vi.clearAllMocks();
    delete process.env.MODULE_GUARD_STRICT;
    mockReflector.getAllAndOverride.mockReturnValue('hr');
    mockPrisma.companyUser.findFirst.mockResolvedValue(null);
  });

  afterEach(() => {
    delete process.env.MODULE_GUARD_STRICT;
  });

  it('allows when no module metadata is present', async () => {
    mockReflector.getAllAndOverride.mockReturnValue(undefined);
    await expect(guard.canActivate(createContext(adminRequest()))).resolves.toBe(true);
    expect(mockPrisma.companyModule.findFirst).not.toHaveBeenCalled();
  });

  it('bypasses super-admins', async () => {
    const req = adminRequest({ user: { role: 'SUPERADMIN', userId: 'root', companyId: null } });
    await expect(guard.canActivate(createContext(req))).resolves.toBe(true);
    expect(mockPrisma.companyModule.findFirst).not.toHaveBeenCalled();
  });

  it('allows when the module row is enabled', async () => {
    mockPrisma.companyModule.findFirst.mockResolvedValue({ isEnabled: true });
    await expect(guard.canActivate(createContext(adminRequest()))).resolves.toBe(true);
  });

  it('403s when the module row is disabled', async () => {
    mockPrisma.companyModule.findFirst.mockResolvedValue({ isEnabled: false });
    await expect(guard.canActivate(createContext(adminRequest()))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('fails open when no entitlement row exists (legacy migration path)', async () => {
    mockPrisma.companyModule.findFirst.mockResolvedValue(null);
    await expect(guard.canActivate(createContext(adminRequest()))).resolves.toBe(true);
  });

  it('403s on missing row when MODULE_GUARD_STRICT=true', async () => {
    process.env.MODULE_GUARD_STRICT = 'true';
    mockPrisma.companyModule.findFirst.mockResolvedValue(null);
    await expect(guard.canActivate(createContext(adminRequest()))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('403s when no company can be resolved', async () => {
    const req = { headers: {}, user: { role: 'ADMIN', userId: 'u1' } };
    await expect(guard.canActivate(createContext(req))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('resolves a member company from the x-company-id header', async () => {
    mockPrisma.companyUser.findFirst.mockResolvedValue({ userId: 'u1' });
    mockPrisma.companyModule.findFirst.mockResolvedValue({ isEnabled: true });
    const req = adminRequest({ headers: { 'x-company-id': 'company-2' } });
    await expect(guard.canActivate(createContext(req))).resolves.toBe(true);
    expect(mockPrisma.companyModule.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { companyId: 'company-2', moduleKey: 'hr' } }),
    );
  });
});
