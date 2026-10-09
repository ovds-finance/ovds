import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { PrismaService } from './prisma.service';

@Injectable()
export class TokenBlacklistService {
  private readonly blacklistedTokens = new Map<string, number>();

  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {}

  async blacklistToken(token: string, userId?: string): Promise<void> {
    try {
      const decoded = this.jwtService.decode(token) as { jti?: string; exp?: number; sub?: string };
      if (!decoded?.jti || !decoded?.exp) return;

      const jti = decoded.jti;
      const expiresAt = new Date(decoded.exp * 1000);
      const tokenUserId = userId || decoded.sub;

      await this.prisma.tokenBlacklist.create({
        data: { jti, userId: tokenUserId, expiresAt },
      });
    } catch {
      // Token decode failed, already invalid
    }
  }

  /**
   * Check whether a token has been revoked.
   *
   * `JwtStrategy.validate()` only has the `jti` claim at hand, not the full
   * token. Passing the raw jti to this method made `jwtService.decode()` return
   * null (it expects a compact JWS), so this always resolved to `false` and the
   * blacklist was written but never consulted — logout did not revoke.
   */
  async isBlacklisted(jti: string): Promise<boolean> {
    if (!jti) return false;
    try {
      const existing = await this.prisma.tokenBlacklist.findUnique({
        where: { jti },
      });
      return !!existing;
    } catch {
      // A blacklist lookup failure must not silently grant access to a token
      // that may have been revoked. Fail closed.
      return true;
    }
  }

  /** Full-token variant for callers that genuinely hold a JWT. */
  async isTokenBlacklisted(token: string): Promise<boolean> {
    const decoded = this.jwtService.decode(token) as { jti?: string } | null;
    if (!decoded?.jti) return false;
    return this.isBlacklisted(decoded.jti);
  }

  async blacklistAllUserTokens(userId: string): Promise<void> {
    const activeSessions = await this.prisma.session.findMany({
      where: { userId, isActive: true },
    });

    for (const session of activeSessions) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: { isActive: false, revokedAt: new Date() },
      });
    }
  }

  async cleanupExpiredTokens(): Promise<number> {
    const result = await this.prisma.tokenBlacklist.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    return result.count;
  }
}
