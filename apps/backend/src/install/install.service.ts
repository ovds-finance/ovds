import { createHash, timingSafeEqual } from 'crypto';
import { readFileSync } from 'fs';

import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { BCryptSaltRounds } from '@ovds/shared';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../common/prisma.service';

import { InstallSetupDto } from './install.dto';

const SUPER_ADMIN_ROLES = ['SUPERADMIN', 'SPURADMIN'] as const;

@Injectable()
export class InstallService {
  constructor(private readonly prisma: PrismaService) {}

  configuredSecret(): string | undefined {
    const file = process.env.INSTALL_SECRET_FILE;
    if (file) {
      try {
        const value = readFileSync(file, 'utf8').trim();
        if (value) return value;
      } catch {
        // fall through to the plain env var
      }
    }
    return process.env.INSTALL_SECRET || undefined;
  }

  secretRequiredHere(): boolean {
    return process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'staging';
  }

  matchesSecret(provided: string, expected: string): boolean {
    const a = createHash('sha256').update(provided).digest();
    const b = createHash('sha256').update(expected).digest();
    return timingSafeEqual(a, b);
  }

  assertAuthorized(providedSecret?: string): void {
    const expected = this.configuredSecret();
    if (!expected) {
      if (this.secretRequiredHere()) {
        throw new ServiceUnavailableException('INSTALL_SECRET is not configured');
      }
      return;
    }
    if (!providedSecret || !this.matchesSecret(providedSecret, expected)) {
      throw new UnauthorizedException('Invalid install secret');
    }
  }

  async setup(dto: InstallSetupDto, providedSecret?: string) {
    this.assertAuthorized(providedSecret);

    return this.prisma.$transaction(async (tx) => {
      const existingSuper = await tx.user.findFirst({
        where: { role: { in: [...SUPER_ADMIN_ROLES] } },
        select: { id: true },
      });
      if (existingSuper) {
        throw new ConflictException('Super admin already exists; installation is complete');
      }

      const existingUser = await tx.user.findUnique({
        where: { username: dto.username },
        select: { id: true },
      });
      if (existingUser) {
        throw new ConflictException('Username already exists');
      }

      const password = await bcrypt.hash(dto.password, BCryptSaltRounds);
      return tx.user.create({
        data: {
          username: dto.username,
          password,
          role: 'SUPERADMIN',
          companyId: dto.companyId ?? null,
        },
        select: { id: true, username: true, role: true, companyId: true },
      });
    });
  }
}
