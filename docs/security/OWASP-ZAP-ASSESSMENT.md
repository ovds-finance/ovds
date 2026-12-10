# OWASP ZAP Security Assessment — OVDS

Maps the **Internal Web Application Security Assessment Guide** (OWASP ZAP, v1.0)
to OVDS controls, records the Dec 2026 code audit performed against §8/§13
(manual tests) and §14–§18 (validate, classify, report, retest), and lists the
remediation register. ZAP itself was not run against a live environment in this
pass; findings below are the ZAP-passive-alert equivalents confirmed in code.

## Confirmed findings and fixes (Dec 2026)

| # | Severity | Finding (guide §) | Fix | Retest |
|---|----------|-------------------|-----|--------|
| ZAP-01 | High | Security middleware existed but was never wired: `main.ts` registered none of `SecurityHeadersMiddleware`, `CookieParserMiddleware`, `SanitizeInputMiddleware`, `TenantSubdomainMiddleware`, `CsrfProtectionMiddleware`. Responses carried no CSP/HSTS/`X-Frame-Options`/nosniff/Permissions-Policy, cookies were unparsed, client-supplied `x-company-id` was not stripped (tenant impersonation), input sanitization and CSRF checks never ran (§8.3, §13.2–13.4) | Middleware applied globally in `AppModule.configure()` in AGENTS §1 order (compression omitted — no `compression` package in the workspace, and compressing sensitive JSON is a BREACH concern); `main.ts` now disables `x-powered-by`, honours `TRUST_PROXY`, uses `CorsService`, defaults to port 3000 | `security-middleware.spec.ts` |
| ZAP-02 | Medium | HSTS and `Secure` cookies only in `NODE_ENV=production` — a staging (HTTPS) scan still flags missing HSTS / insecure cookies (§8.3) | HSTS + `Secure` in every deployed environment; skipped only for `development`/`test` (plain-http localhost) | `security-middleware.spec.ts` |
| ZAP-03 | Medium | Error disclosure (§13.6): `HttpExceptionFilter` returned `stack`/`error` in every non-production environment and echoed raw plain-`Error` messages; `PrecisionValidationFilter` leaked raw decimal-overflow `detail` and passed raw 5xx responses through on the `main.ts` path | 5xx messages sanitized in all environments, `details`/`errors`/`prismaCode` dropped on 5xx, stack traces logged server-side only, never serialized | `http-exception.filter.spec.ts` |
| ZAP-04 | Medium | Session invalidation (§13.3): logout cleared cookies at path `/` while they were set at `/api` and `/api/auth/refresh` (browsers keep them), only blacklisted the Bearer token (cookie-only clients stayed valid), and `RefreshTokenGuard` never consulted the blacklist, so a logged-out refresh token could mint new sessions | `clearCookie` mirrors the exact set paths/flags; logout revokes Bearer **and** cookie access/refresh tokens; refresh guard rejects blacklisted tokens | `logout-cookie.spec.ts`, `refresh-token.guard.spec.ts` |
| ZAP-05 | Medium | OTP (§13.9): codes stored in plaintext and `verifyOtp` allowed unlimited guesses within the 10-min TTL (§13.1, §13.7) | SHA-256 hash at rest (`code VARCHAR(64)`), failed-attempt counter expiring the code after 5 tries (`OTP_MAX_ATTEMPTS`); migration `20261210000001_otp_code_hash_and_attempts` expires pending plaintext codes | `otp.service.spec.ts` |
| ZAP-06 | Low | Frontend nginx (§8.3): no CSP/HSTS/Permissions-Policy/CORP/COOP, `server_tokens` on, `X-Frame-Options: SAMEORIGIN`, and static-asset/location `add_header` blocks silently dropped server-level headers; portal Dockerfile copied a non-existent `nginx.conf` | Hardened `apps/frontend/nginx.conf`, created `apps/portal/nginx.conf` (also un-breaks the portal image build); index shell served `no-store` | Config review; retest with ZAP baseline against the Docker image |
| ZAP-07 | Low | CORS (§12.2): `main.ts` bypassed `CorsService` with a hard-coded `ALLOWED_DOMAINS` origin and no `x-xsrf-token`/`x-company-id` allowed headers; empty dev allowlist | `main.ts` uses `CorsService`; dev origins default to the AGENTS port map; `ALLOWED_DOMAINS` still honoured as legacy alias | `cors.service.spec.ts` |
| ZAP-08 | Info | Backend Docker healthcheck/exposure probed port 3001 while the app defaulted to 4000 and docs say 3000 | App default port 3000 (`PORT` env still honoured); Dockerfile `EXPOSE 3000`, healthcheck uses `$PORT` | `Dockerfile` review |

### Accepted residual risks (documented, not fixed here)

- **Login returns `access_token` in the JSON body** (`POST /auth/login`, OVD-012) for SPA clients that store it in `localStorage`, in addition to the HttpOnly cookie. Register/refresh are cookie-only. Moving portals to cookie-only auth is a client migration, tracked separately.
- **`GET /auth/check-email` enumerates accounts** (409 vs 200) for registration UX. It is throttled at the register limit; login itself stays generic (`Invalid credentials`).
- **Login CSRF exemption**: pre-auth endpoints are exempt from the double-submit check (stale-cookie false positives); mitigated by `SameSite=Strict` on all auth cookies.
- **COEP `require-corp`** is set on API responses by `SecurityHeadersMiddleware` but deliberately not on the static nginx apps, where it can break Google Fonts/cross-origin subresources.
- **ZAP active/full scans, DB backups/restore drills, test-account provisioning and the §22 release gates** are operational processes outside this code change; run `zap-baseline.py` in CI against staging and `zap-full-scan.py` only in the dedicated test environment.

## OVDS Security Controls Summary

| Control | Implementation |
|---------|----------------|
| Security headers (CSP, HSTS, X-Frame-Options, nosniff, Referrer/Permissions/CORP/COOP/COEP) | `SecurityHeadersMiddleware` (wired in `AppModule.configure`), hardened nginx configs for the static apps |
| Authentication | JWT (Bearer + HttpOnly cookies), account lockout, OTP MFA |
| Session revocation | `TokenBlacklistService` consulted by `JwtStrategy` and `RefreshTokenGuard`; password change/reset revokes all sessions |
| Authorization | `APP_GUARD` chain: `CustomThrottlerGuard` → `StatusCodeAbuseGuard` → `PermissionsGuard` → `ModuleSubscriptionGuard`, plus `ZoneIsolationGuard`/`RolesGuard` per route |
| Rate limiting | `@Throttle(...)` (`common/throttle.decorator.ts`) + global throttler |
| Input validation | Zod pipes + `SanitizeInputMiddleware` (wired) |
| CSRF | Double-submit cookie enforced for cookie-authenticated requests (`x-xsrf-token`); Bearer-only clients exempt |
| Tenant isolation | `TenantSubdomainMiddleware` strips untrusted `x-company-id` (wired); internal calls require `x-internal-token` |
| Error disclosure | Both global filters sanitize 5xx and never serialize stack traces |
| Audit logging | `AuditLogModule` / security services |

## Phase 1 — Passive Scanning (Safe for Staging)

```powershell
docker run --rm -v "${PWD}:/zap/wrk/:rw" -t ghcr.io/zaproxy/zaproxy:stable `
  zap-baseline.py -t https://staging.example.internal -r zap-baseline-report.html
```

Expected clean passive alerts after ZAP-01/02/06: Content-Security-Policy,
X-Content-Type-Options: nosniff, X-Frame-Options (DENY), Strict-Transport-Security
(deployed environments), no stack traces, `Secure`+`HttpOnly`+`SameSite` cookies,
no `X-Powered-By`.

## Phase 3 — Authenticated Scanning

- **Login URL:** `POST /api/auth/login` (JSON `{email, password}`; the app's
  field is `email`)
- **Logged-in indicator:** HTTP 200 with `token` in the JSON body
- **Header:** `Authorization: Bearer {{token}}`
- Create separate ZAP users per role (normal user, supervisor, admin, auditor)
  and repeat the scan per user for §13.2 authorization checks.

## Phase 5 — API Scanning

The backend does not mount Swagger UI (no unauthenticated `/api/docs` surface),
so import the API definition from the test environment's OpenAPI export if one
is published for the engagement, or spider the authenticated session. Verify
manually: authentication on every non-public route, RBAC denial cross-role,
tenant scoping (client `x-company-id` must be ignored), throttling on
login/reset/OTP endpoints.

## Pre-Scan Checklist (from Assessment Guide §11.2)

- [ ] Database backup/snapshot completed and restore tested
- [ ] Synthetic test data loaded (no real PII)
- [ ] Email/SMS notifications disabled or redirected
- [ ] Payment integrations in sandbox mode
- [ ] Test accounts created per role
- [ ] Dangerous URLs excluded from active scan (bulk delete, payment submit)
- [ ] Application owner notified

## Retesting

1. Re-run the unit specs named in the register (`pnpm nx test backend` subsets
   under `src/common` and `src/auth`).
2. Re-run the ZAP baseline scan and confirm the alert count decreased.
3. Repeat the original manual reproduction (§13) for each fixed finding before
   marking it Fixed in the register.
