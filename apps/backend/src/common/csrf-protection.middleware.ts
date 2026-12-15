import * as crypto from 'crypto';

import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class CsrfProtectionMiddleware implements NestMiddleware {
  private static readonly cookieName = 'csrf_token';
  private readonly headerName = 'x-xsrf-token';
  private readonly safeMethods = ['GET', 'HEAD', 'OPTIONS'];

  // Public auth routes that are pre-authentication bootstrapping endpoints.
  // CSRF protection on these provides no security benefit (an attacker cannot
  // exploit a victim's credentials via CSRF on a login form) and causes the
  // 400 "Invalid CSRF token" error when a stale csrf_token cookie is present
  // in the browser from a prior session but no x-xsrf-token header is sent.
  private readonly publicPaths = [
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/check-email',
    '/api/auth/forgot-password',
    '/api/auth/reset-password',
    '/api/auth/otp/send',
    '/api/auth/otp/2fa',
    // DOM tamper alert beacon — fired from security-shield.js; sendBeacon
    // does not attach cookies, so CSRF validation would always fail.
    '/api/security/dom-alert',
    // Socket.IO polling transport sends POST requests during WS handshake.
    // The socket.io-client library does not forward custom HTTP headers on
    // these low-level transport requests, so CSRF validation always fails
    // with 400. Socket.IO uses its own auth handshake (JWT via auth.token)
    // which is a stronger per-connection check than cookie-based CSRF.
    '/socket.io',
  ];

  use(req: Request, res: Response, next: NextFunction) {
    if (this.safeMethods.includes(req.method)) {
      return next();
    }

    // Skip CSRF check for public pre-authentication endpoints.
    // Check both req.path and req.originalUrl to handle proxy setups where
    // the global prefix may or may not be present on req.path.
    const path = req.path;
    const originalUrl = req.originalUrl?.split('?')[0] ?? path;
    if (
      this.publicPaths.some(
        (p) =>
          path === p ||
          path.startsWith(p + '/') ||
          originalUrl === p ||
          originalUrl.startsWith(p + '/'),
      )
    ) {
      return next();
    }

    const cookieToken = req.cookies?.[CsrfProtectionMiddleware.cookieName];
    // Double-submit only guards requests that authenticate with the
    // access_token cookie. Bearer-only clients (mobile, API keys, SPA
    // clients sending Authorization) cannot be forged cross-site — a
    // cross-site attacker cannot set the Authorization header — so they
    // are exempt, as are unauthenticated requests with no session cookie.
    const usesCookieAuth = Boolean(req.cookies?.['access_token']);
    if (!cookieToken || !usesCookieAuth) {
      return next();
    }

    const headerToken = req.headers[this.headerName];
    const cookieBuf = Buffer.from(cookieToken);
    const headerBuf = Buffer.from(typeof headerToken === 'string' ? headerToken : '');
    const tokenMatches =
      cookieBuf.length === headerBuf.length && crypto.timingSafeEqual(cookieBuf, headerBuf);
    if (!tokenMatches) {
      res.status(400).json({
        statusCode: 400,
        errorCode: 'BAD_REQUEST',
        message: 'Invalid CSRF token',
        timestamp: new Date().toISOString(),
        path: req.path,
      });
      return;
    }

    next();
  }

  static setCsrfCookie(res: Response) {
    const token = crypto.randomBytes(32).toString('hex');
    const env = process.env.NODE_ENV ?? '';
    res.cookie(CsrfProtectionMiddleware.cookieName, token, {
      // httpOnly MUST be false — the frontend JS reads it to send the header
      httpOnly: false,
      // Secure everywhere except local http development/tests.
      secure: env !== 'development' && env !== 'test',
      // SameSite=Strict: cookie is never sent on cross-site requests,
      // providing the strongest CSRF protection available.
      sameSite: 'strict',
      path: '/',
      // Match the access-token lifetime so CSRF token does not outlive the session.
      // ACCESS_TOKEN_MAX_AGE is in milliseconds (from @ovds/shared constants).
      maxAge: parseInt(process.env.CSRF_COOKIE_MAX_AGE || '86400000', 10),
    });
    return token;
  }
}
