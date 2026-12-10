import { describe, expect, it, vi } from 'vitest';

import { OtpService } from './otp.service';
import { hashToken } from './security-utils';

function makeService() {
  const record: any = {
    id: 'otp-1',
    email: 'a@example.com',
    purpose: 'LOGIN',
    status: 'PENDING',
    code: '',
    attempts: 0,
    expiresAt: new Date(Date.now() + 600_000),
  };
  const prisma: any = {
    otpCode: {
      count: vi.fn(async () => 0),
      updateMany: vi.fn(async () => ({ count: 1 })),
      create: vi.fn(async ({ data }: any) => {
        Object.assign(record, data);
        return record;
      }),
      findFirst: vi.fn(async () => (record.status === 'PENDING' ? record : null)),
      update: vi.fn(async ({ data }: any) => {
        Object.assign(record, data);
        return record;
      }),
    },
  };
  const config: any = { get: (_key: string, fallback?: unknown) => fallback };
  return { svc: new OtpService(prisma, config), record, prisma };
}

describe('OtpService', () => {
  it('stores only the SHA-256 hash of the code, never the plaintext', async () => {
    const { svc, record } = makeService();
    const code = await svc.generateOtp('a@example.com', 'LOGIN');
    expect(record.code).not.toBe(code);
    expect(record.code).toBe(await hashToken(code));
    expect(record.code).toHaveLength(64);
  });

  it('verifies the correct plaintext code against the stored hash', async () => {
    const { svc } = makeService();
    const code = await svc.generateOtp('a@example.com', 'LOGIN');
    await expect(svc.verifyOtp('a@example.com', code, 'LOGIN')).resolves.toBe(true);
  });

  it('expires the code after 5 failed attempts and then rejects even the correct code', async () => {
    const { svc, record } = makeService();
    const code = await svc.generateOtp('a@example.com', 'LOGIN');

    for (let i = 0; i < 5; i++) {
      await expect(svc.verifyOtp('a@example.com', '000000', 'LOGIN')).rejects.toThrow('Invalid OTP code');
    }
    expect(record.attempts).toBe(5);
    expect(record.status).toBe('EXPIRED');

    await expect(svc.verifyOtp('a@example.com', code, 'LOGIN')).rejects.toThrow('OTP not found or already used');
  });
});
