import { Injectable, UnauthorizedException , CanActivate, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { TokenBlacklistService } from '../../common/token-blacklist.service';


/**
 * RefreshTokenGuard
 *
 * Validates the refresh token found in the `refresh_token` HttpOnly cookie
 * (or Authorization header as fallback) against JWT_REFRESH_SECRET.
 * Populates req.user with the decoded payload so downstream handlers can
 * call authService.refreshToken(req.user.userId, ...) safely.
 *
 * This guard intentionally does NOT use the `jwt` Passport strategy, which
 * validates against JWT_SECRET (the access-token secret). Using JwtAuthGuard
 * on the refresh endpoint would block clients whose access token has expired —
 * the exact scenario where they need to refresh.
 */
@Injectable()
export class RefreshTokenGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly tokenBlacklistService: TokenBlacklistService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();

    // Prefer the HttpOnly refresh-token cookie; fall back to Bearer header
    const token: string | undefined =
      req.cookies?.refresh_token ||
      req.headers?.authorization?.replace('Bearer ', '');

    if (!token) {
      throw new UnauthorizedException('Refresh token is missing');
    }

    const secret = this.config.get<string>('JWT_REFRESH_SECRET');
    if (!secret) {
      throw new UnauthorizedException('Refresh secret is not configured');
    }

    try {
      const payload = this.jwtService.verify(token, { secret });
      if (await this.tokenBlacklistService.isTokenBlacklisted(token)) {
        throw new UnauthorizedException('Refresh token has been revoked. Please log in again.');
      }
      // Normalise to the same shape the JwtStrategy sets on req.user
      req.user = {
        userId:    payload.sub,
        email:     payload.email,
        role:      typeof payload.role === 'string' ? payload.role.toUpperCase() : payload.role,
        jti:       payload.jti,
        companyId: payload.companyId ?? null,
      };
      req._refreshToken = token; // pass through so the controller can blacklist it
      return true;
    } catch {
      throw new UnauthorizedException('Refresh token is invalid or has expired. Please log in again.');
    }
  }
}
