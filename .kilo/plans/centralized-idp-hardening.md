# Plan — Harden the existing OIDC IdP into a production centralized identity layer

**Decision (approved):** Harden the existing custom IdP (`apps/backend/src/oidc-idp`) — do not replace with Keycloak/Zitadel.
**Scope:** Backend IdP + 8 apps (frontend, portal, ovds-mor, bank, external-auditor, developer, mobile, pos-pwa). `apps/public` does not exist (excluded).
**Principle:** `/oidc/*` becomes the single canonical login/registration/onboarding. Legacy `/auth/*` stays only for business APIs during transition, then its login/register/refresh surface is retired.

---

## Current state (evidence)

- IdP server: `apps/backend/src/oidc-idp/` — `oidc-idp.controller.ts` (`@Controller('oidc')`), `oidc-idp.service.ts`, `jwt.ts`, `pkce.ts`, `sso-session.ts`, `clients.ts`, `totp-mfa.ts`, `webauthn.ts`, `developer-gate.ts`.
- 8 clients already registered in `clients.ts:50-179` (frontend/portal/ovds-mor/bank/external-auditor/developer/mobile/pos-pwa) with `requireRoles`, `mfaRequired`, `webauthnRequired`, `registrationOpen`, `portals`.
- Shared BFF client: `packages/shared/src/auth/auth-bff.ts` (correct S256 `generatePkce` at `:77-83`, `initiateLogin` `:96`, `completeLogin` `:120`, `fetchUserinfo` `:168`, `logout` `:179`).
- Role→shell routing: `packages/shared/src/auth/app-routing.ts` (`ROLE_APP_ROUTING`, `DEV_APP_ORIGINS`, `APP_SHELL_ORIGIN`).

## Gaps to close (from audit)

1. **In-memory IdP stores** — `oidc-idp.service.ts:63-123` (`SsoSessionStore`), `:126-142` (`OnboardingStore`), `:155-212` (`RefreshTokenStore`, `revokedJtiStore`), `pkce.ts` (`authCodeStore`), `totp-mfa.ts` (`mfaStore`, challenge store), `webauthn.ts` (stores), `developer-gate.ts` (invites). Breaks multi-instance/SSO.
2. **HS256 symmetric signing + fake JWKS** — `jwt.ts:46-52,142-158` publishes the secret as an `oct` key; `oidc-idp.service.ts:258` advertises `HS256`. Needs RS256/ES256 + public JWKS.
3. **`allowed_clients` documented but not emitted** — claimed in discovery (`oidc-idp.service.ts:261`) but absent from `accessPayload` (`jwt.ts:62-75`).
4. **Two login stacks** — legacy `/auth/login` (`auth/auth.controller.ts:110`) is still the live path used by most apps; IdP `/oidc/login` (`oidc-idp.controller.ts:297`) re-implements bcrypt inline and bypasses `AccountLockoutService`/blacklist.
5. **frontend outlier** — Auth0 + localStorage Bearer tokens (`ovds_token`, `auth0_token`, `ovds_refresh_token` in `apps/frontend/src/rbac/AuthContext.tsx:130,268`; `services/api.ts:136-142`). XSS risk.
6. **bank hand-rolls OIDC** — `apps/bank/src/pages/OidcAuthorizePage.tsx`, `OidcCallbackPage.tsx` (manual PKCE + token exchange) instead of `@ovds/shared`.
7. **mobile PKCE bug** — `apps/mobile/src/store/useAuthStore.ts:104-122` sends raw verifier as `code_challenge` (must be `SHA256(verifier)`); `Math.random()` for `state`/`nonce`; client-id default `mobile-client` vs `.env.example` `mobile`.
8. **Client registry is code, not data** — `clients.ts` hard-coded; secrets in env.
9. **Dev cookie collisions** — all apps on `localhost`; need per-app hostnames + `__Host-` cookies (IdP already uses `__Host-{clientId}-session` in `sso-session.ts:31-46`; SPAs still share `ovds_csrf`).

---

## Phase 0 — Fix concrete bugs (no architecture change)

**0.1 Mobile PKCE correctness** — `apps/mobile/src/store/useAuthStore.ts`
- Compute `code_challenge = base64url(SHA256(code_verifier))` (use `expo-crypto` `digestStringAsync` or `react-native-quick-crypto`; verifier already generated). Replace `:121-122`.
- Replace `Math.random()` `state`/`nonce` (`:112,120`) with `crypto.getRandomValues`-backed values.
- Fix client-id default `mobile-client` → `mobile` (`:100`) and align `.env.example`.

**0.2 Emit `allowed_clients` claim** — `apps/backend/src/oidc-idp/jwt.ts`
- Add `allowedClients` to `OidcTokenPayload` and include `allowed_clients: payload.allowedClients` in `accessPayload` (`:62-75`) and id token. Populate from the same computation already in `oidc-idp.service.ts:449-452`.

**0.3 Migrate `bank` to the shared BFF client**
- Replace `apps/bank/src/pages/OidcAuthorizePage.tsx` + `OidcCallbackPage.tsx` with `initiateLogin`/`completeLogin` from `@ovds/shared` (mirror portal `apps/portal/src/pages/OidcCallbackPage.tsx`).
- Remove `ovds:pkce_verifier` manual handling; keep Refine `authProvider` but call shared helpers.

**0.4 Docs/registry hygiene**
- Add `apps/developer` (port 4204) to `AGENTS.md` app table + module/role notes; remove stale `apps/public` row.

**Verify 0:** `pnpm nx typecheck backend frontend bank mobile`; `pnpm vitest run apps/backend/src/route-registry.spec.ts apps/pos-pwa/src/__tests__/sync-auth.spec.ts`; manual OIDC login for bank + mobile in browser.

---

## Phase 1 — Harden the IdP (core)

**1.1 Asymmetric signing (RS256) + real JWKS** — ✅ DONE
- ✅ `oidc-idp/key-provider.ts` (new): cached singleton, `OIDC_SIGNING_MODE=rs256|hs256` (default hs256), load PEM env → file → auto-generate 2048-bit + persist (0o600), stable `kid`, public-only JWK.
- ✅ `jwt.ts`: mode-aware `signOptions` (RS256 `secret:privateKeyPem` + `keyid`; HS256 `secret`), `signTokens`/`verifyToken`/`jwk()` branch on mode; `jwk()` returns RSA public `n,e`.
- ✅ `oidc-idp.service.ts`: discovery advertises `RS256|HS256`; `jwks_uri`/`jwks()` unchanged wiring.
- ✅ `jwt.strategy.ts`: `secretOrKeyProvider` dual-verify by header `alg`; **NEW** `validateIssuerAudience()` enforces `iss`+`aud` on IdP tokens (legacy tokens w/o iss/aud pass). Spec: `jwt.strategy.spec.ts` (7 tests).
- Verify: `@nestjs/jwt` RS256 sign→verify (public key) + verify via JWK `(n,e)` ✓; HS256 dual-path ✓; isolated `tsc` EXIT=0; route-registry 4/4 + strategy 7/7.

**1.2 Persist all IdP stores** — 🚧 IN PROGRESS
- ✅ **1.2a (done):** `store-config.ts` (new) — `OIDC_STORE=memory|redis|prisma` (default memory), lazy ioredis client.
- ✅ **1.2a (done):** `pkce.ts` — `AuthorizationCodeStoreLike` + `RedisAuthorizationCodeStore` (atomic `GETDEL`) + factory. Spec `pkce.spec.ts` (7).
- ✅ **1.2b-refresh (done):** `refresh-token-store.ts` (new) — `RefreshTokenStoreLike` + `MemoryRefreshTokenStore` + `PrismaRefreshTokenStore` (durable `oidc_refresh_tokens` table, atomic single-use `consume` via `updateMany` where `revoked:false`), factory by `OIDC_STORE`. `oidc-idp.service.ts` drops the inline store; `refreshTokenStore` is now an async instance wired in `onModuleInit`; all 5 call sites `await`. New Prisma model + `db push` + generate. Spec `refresh-token-store.spec.ts` (7). **Verified vs real MySQL**: consume#1=1, consume#2=0, concurrent → exactly one winner.
- ⏳ **1.2b-rest (next):** SSO session store (~15 sync call sites), `revokedJtiStore` (now largely redundant — IdP revoke also writes TokenBlacklist), MFA/WebAuthn challenges, developer invites. SSO sessions need the same async conversion; higher call-site count.
- Verify 1.2a+refresh: `pkce.spec`(7) + `refresh-token-store.spec`(7) + `jwt.strategy.spec`(7) + `oidc-idp.controller.login.spec`(6) + `oidc-idp.revoke.spec`(4) + `route-registry`(4) = **35/35**; e2e `token-blacklist` boots AppModule (memory store) green.

**1.3 DB-backed client registry** — ✅ DONE
- ✅ New Prisma model `OidcClient` → table `oidc_clients` (clientId PK, clientSecret, tokenAuthMethod, JSON array cols for grantTypes/redirectUris/postLogoutRedirectUris/scopes/requireRoles/portals, TTLs, policy flags, isActive). Added additively; `prisma validate` OK, `db push` applied to `usc`, `prisma generate` regenerated client.
- ✅ `clients-db.ts` (new): `loadOidcClientsFromDb(prisma)` — loads rows into an in-memory cache, seeds from static `OIDC_CLIENTS` when the table is empty, maps JSON cols → `OidcClient`. Any error leaves the static registry in place (dev/CI safe).
- ✅ `clients.ts`: added `setOidcClientsCache`/`isOidcClientCacheLoaded` + `registry()` indirection so the synchronous `getOidcClient`/`listOidcClientIds`/`isValidRedirectUri`/`isValidPostLogoutRedirectUri` read the DB cache when loaded, else the static map.
- ✅ `OidcIdpService.onModuleInit` calls the loader at bootstrap; `computeAllowedClients` now uses `getOidcClient` (respects cache).
- **Verify:** AppModule boots via e2e (2/2 token-blacklist) → seeds 8 clients; `SELECT` confirms `oidc_clients` rows (mobile=tokenAuthMethod `none`, others `client_secret_post`). Unit suite 28/28.

**1.4 Unify login: `/oidc` canonical** — 🚧 PARTIAL
- ✅ **1.4a (done, security):** IdP `POST /oidc/login` now reuses `AuthService.validateUser` (lockout via `AccountLockoutService`, `isActive`, bcrypt, generic errors) instead of inline `bcrypt.compare` (`oidc-idp.controller.ts:334-353`). `OidcIdpModule` imports `AuthModule` (one-way, no cycle). Spec `oidc-idp.controller.login.spec.ts` (4 tests).
- ⏳ 1.4b: deprecate/route legacy `/auth/login`+`/auth/register` to delegate to IdP or mark deprecated; ensure shared BFF uses `/oidc/*` exclusively.
- ✅ **1.4c (done):** IdP register (`oidc-idp.controller.ts`) now enforces `validatePassword(DEFAULT_PASSWORD_POLICY)` server-side before hashing (was HTML-only `minlength`, bypassable by direct POST). Spec covers weak-password 400 + bcrypt hashing.
- ✅ **1.4d (done, security — discovered during work):** IdP `revokeToken`/`revokeTokenByValue` wrote only to a local in-memory `revokedJtiStore` consulted solely by `/oidc/userinfo`, so an IdP logout/revoke did **not** block the access token on business API routes (JwtStrategy reads `TokenBlacklistService`). Fix: `OidcIdpService` now also calls `TokenBlacklistService.blacklistToken()` (authoritative, DB-backed). Exported `TokenBlacklistService` from `AuthModule`. Spec `oidc-idp.revoke.spec.ts` (4 tests).
- ✅ **1.4e (done, multi-instance):** `userinfo` now checks the DB-backed `TokenBlacklistService.isBlacklisted(jti, sub, iat)` instead of the in-memory `revokedJtiStore`; the redundant in-memory set is removed. A token revoked on any instance is now rejected by `/oidc/userinfo` everywhere (previously only the revoking instance's local Set knew).

**Verify 1:** tokens verify against JWKS with `aud`/`iss`; restart backend twice (Redis persistence keeps sessions); run two backend instances behind a proxy and confirm SSO across them; `pnpm nx typecheck backend`.

---

## Phase 2 — Migrate `frontend` off localStorage + Auth0 onto BFF/HttpOnly

- Default `VITE_USE_HTTPONLY_TOKEN=true` everywhere; remove `ovds_token`/`ovds_refresh_token`/`auth0_token` localStorage reads from `apps/frontend/src/rbac/AuthContext.tsx` (`:130,258,268`) and `services/api.ts` (`:136-142`, refresh queue `:239-366`).
- Remove/disable Auth0 path (`Auth0ProviderWrapper`, `auth0Client`, `Auth0Callback`) behind a flag, default off; rely on `/oidc/*`.
- Ensure `createAxiosClient` (`@ovds/ui`) with `withCredentials:true` + CSRF (`ovds_csrf` sessionStorage + `csrf_token` cookie) is used; delete the 648-line bespoke interceptor behaviors that duplicate it.

**Verify 2:** login via IdP; no tokens in localStorage (DevTools → Application); refresh + logout work; `pnpm nx typecheck frontend` + `ci-ratchet.test.ts`.

---

## Phase 3 — Unified registration & onboarding on `/oidc/register` + `/oidc/onboard`

- Single funnel at `oidc-idp.controller.ts:451` (register) + `:586` (onboard), parameterized by `client_id`.
- Per-client policy from DB: `registrationOpen`, developer invite/domain gate (`developer-gate.ts`), TIN/POS/AABE verification steps (reuse `auth/auth.controller.ts` verification services).
- Frontend `Register.tsx` (3-step) and portal `RegisterPage.tsx` (4-step) become thin shells that POST to `/oidc/register`; keep draft UX client-side.

**Verify 3:** register as TAXPAYER → lands portal; developer self-register blocked (403) but invite works; onboarding state persists (Redis/Prisma).

---

## Phase 4 — Local dev topology + production readiness

- Add `auth.ovds.local`, `portal.ovds.local`, `mor.ovds.local`, `bank.ovds.local`, `dev.ovds.local` to hosts file; document in `docs/`.
- Per-app `__Host-{app}-session`/`__Host-csrf` cookie prefixes; keep IdP `__Host-{clientId}-session` (`sso-session.ts:31`).
- Env matrix: `OIDC_ISSUER`, `OIDC_SIGNING_*`, `OIDC_STORE`, `REDIS_URL`, per-client secrets bootstrap, `CORS_ORIGIN` (comma list of all origins).
- pos-pwa: migrate static `M2mApiKey` guard to IdP `client_credentials` tokens (`oidc-idp.service.ts` client_credentials grant) while keeping `M2mApiKey` as fallback.

**Verify 4:** fresh `pnpm db:migrate` + seed; run `backend` + 6 SPAs; cross-portal SSO silent login; `__Host-` cookies present; run `pnpm nx run-many --target=typecheck --all` + CI ratchet suite.

---

## Critical files

- IdP: `apps/backend/src/oidc-idp/{jwt.ts,sso-session.ts,oidc-idp.service.ts,pkce.ts,totp-mfa.ts,webauthn.ts,clients.ts,developer-gate.ts,oidc-idp.controller.ts}`.
- Legacy auth: `apps/backend/src/auth/{auth.controller.ts,auth.service.ts,strategies/jwt.strategy.ts}`.
- Prisma: `packages/database/prisma/schema.prisma` (add `OidcClient`, `OidcRefreshToken`, `DeveloperInvite`, `WebAuthnCredential`).
- Shared: `packages/shared/src/auth/{auth-bff.ts,app-routing.ts}`.
- Frontends: `apps/frontend/src/{rbac/AuthContext.tsx,services/api.ts}`; `apps/bank/src/pages/{OidcAuthorizePage.tsx,OidcCallbackPage.tsx}`; `apps/portal/src/pages/OidcCallbackPage.tsx` (reference); `apps/mobile/src/store/useAuthStore.ts`.
- Docs: `AGENTS.md` (add developer, drop public).

## Risks / mitigations

- **RS256 cutover breaks existing HS256 tokens** → support dual-verify (HS256 grace) during rollout; bump `kid` rotation.
- **Redis dependency** → `OIDC_STORE=memory` fallback for dev/CI; Redis only required in prod/multi-instance.
- **Frontend BFF migration touches many call sites** → land behind `VITE_USE_HTTPONLY_TOKEN` flag; keep bearer path until flag default flips.
- **Schema migration on 370+ model Prisma** → additive models only; run `prisma migrate` in dev, `db push` guard in CI.

---

## Validation log (this session)

**Unit specs (28/28):** `pkce.spec` (7) · `oidc-idp.controller.login.spec` (6) · `oidc-idp.revoke.spec` (4) · `jwt.strategy.spec` (7) · `route-registry` (4).

**E2E (real MySQL `usc` @127.0.0.1:3306, full `AppModule` boot) — all green:**
- `token-blacklist.e2e-spec` 2/2 — proves the AuthModule→OidcIdpModule import + TokenBlacklistService injection boot cleanly AND IdP revocation works end-to-end.
- `jwt-expiration.e2e-spec` + `password-complexity.e2e-spec` 7/7 — JWT signing/verify + password policy intact.
- `rbac-escalation.e2e-spec` (5) + `mfa-enforcement.e2e-spec` (1) — JwtStrategy `iss`/`aud` dual-verify doesn't break RBAC/MFA token flows.

**Isolated `tsc`** over all touched files + transitive auth graph → EXIT=0. (Full `nx typecheck backend` exceeds the 10-min env limit — known OOM/slow issue, not a code error.)

**Environment note:** MySQL up (3306), backend up (3000), Redis DOWN (6379), `REDIS_ENABLED=false`. Redis-dependent 1.2b verification requires starting Redis; 1.3 requires a Prisma migration on the live `usc` DB.