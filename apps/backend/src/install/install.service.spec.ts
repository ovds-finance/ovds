import { ConflictException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { PrismaService } from '../common/prisma.service';

import { InstallService } from './install.service';

const ENV_KEYS = ['NODE_ENV', 'INSTALL_SECRET', 'INSTALL_SECRET_FILE'] as const;
let savedEnv: Record<string, string | undefined>;

beforeEach(() => {
  savedEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
  delete process.env.INSTALL_SECRET;
  delete process.env.INSTALL_SECRET_FILE;
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
});

function fakePrisma(opts: { superExists?: boolean; userExists?: boolean } = {}) {
  const created: Record<string, unknown>[] = [];
  const tx = {
    user: {
      findFirst: async () => (opts.superExists ? { id: 'existing-super' } : null),
      findUnique: async () => (opts.userExists ? { id: 'existing-user' } : null),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        created.push(data);
        return {
          id: 'user-1',
          username: data.username,
          role: data.role,
          companyId: data.companyId ?? null,
        };
      },
    },
  };
  const prisma = {
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
  } as unknown as PrismaService;
  return { prisma, created };
}

const dto = { username: 'superadmin@ovds.com', password: 'SuperAdmin@2026!' };

describe('InstallService.setup', () => {
  it('refuses in production when INSTALL_SECRET is not configured', async () => {
    process.env.NODE_ENV = 'production';
    const { prisma, created } = fakePrisma();
    const svc = new InstallService(prisma);
    await expect(svc.setup(dto)).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(created).toHaveLength(0);
  });

  it('refuses in staging when INSTALL_SECRET is not configured', async () => {
    process.env.NODE_ENV = 'staging';
    const { prisma } = fakePrisma();
    const svc = new InstallService(prisma);
    await expect(svc.setup(dto, 'anything')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rejects a wrong install secret', async () => {
    process.env.NODE_ENV = 'production';
    process.env.INSTALL_SECRET = 'correct-secret';
    const { prisma, created } = fakePrisma();
    const svc = new InstallService(prisma);
    await expect(svc.setup(dto, 'wrong-secret')).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(svc.setup(dto)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(created).toHaveLength(0);
  });

  it('creates the first SUPERADMIN with a hashed password when the secret matches', async () => {
    process.env.NODE_ENV = 'production';
    process.env.INSTALL_SECRET = 'correct-secret';
    const { prisma, created } = fakePrisma();
    const svc = new InstallService(prisma);

    const user = await svc.setup(dto, 'correct-secret');

    expect(user).toEqual({
      id: 'user-1',
      username: 'superadmin@ovds.com',
      role: 'SUPERADMIN',
      companyId: null,
    });
    expect(created).toHaveLength(1);
    expect(created[0].role).toBe('SUPERADMIN');
    expect(created[0].password).not.toBe(dto.password);
    await expect(bcrypt.compare(dto.password, created[0].password as string)).resolves.toBe(true);
  });

  it('refuses when a super admin already exists', async () => {
    process.env.NODE_ENV = 'development';
    const { prisma, created } = fakePrisma({ superExists: true });
    const svc = new InstallService(prisma);
    await expect(svc.setup(dto)).rejects.toBeInstanceOf(ConflictException);
    expect(created).toHaveLength(0);
  });

  it('allows setup in development when no secret is configured', async () => {
    process.env.NODE_ENV = 'development';
    const { prisma, created } = fakePrisma();
    const svc = new InstallService(prisma);
    await expect(svc.setup(dto)).resolves.toMatchObject({ role: 'SUPERADMIN' });
    expect(created).toHaveLength(1);
  });

  it('matchesSecret is length-independent (no timingSafeEqual throw)', () => {
    const { prisma } = fakePrisma();
    const svc = new InstallService(prisma);
    expect(svc.matchesSecret('abc', 'abc')).toBe(true);
    expect(svc.matchesSecret('abc', 'abcd')).toBe(false);
    expect(svc.matchesSecret('abc', 'abd')).toBe(false);
  });
});
