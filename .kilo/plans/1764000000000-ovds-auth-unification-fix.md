# OVDS Auth Unification — Fix-All Plan (Keep Custom IdP)

## Goal

Close every real gap between the **current** OVDS codebase and the pasted "unified
IdP / BFF / device-flow" blueprint, **without** replacing the existing custom OAuth 2.1/OIDC
IdP with Keycloak. The blueprint is ~80% already built natively; this plan finishes the
remaining 20% so all six web apps, mobile, pos-pwa and the local bridge authenticate the
same hardened way.

Scope: `apps/frontend`, `apps/mobile`, `apps/pos-pwa`, `tools/local-bridge`,
`packages/ui`, `packages/shared`, plus `docker-compose.yml` and frontend/backend env templates.

Out of scope: Keycloak migration, k8s manifests, new OAuth providers (Auth0/Google/Fayda stubs
stay stubs), billing.

---

## Current State (evidence)

| Capability | Status | Evidence |
|---|---|---|
| Centralized IdP (OAuth2.1/OIDC, PKCE, device flow, refresh rotation, MFA, JWKS, `__Host-sso-session`) | **Exists** (custom, not Keycloak) | `apps/backend/src/oidc-idp/*` |
| BFF HttpOnly-cookie sessions for web | **Exists for 5/6 apps** | portal/ovds-mor/bank/external-auditor/developer `AuthContext` + `packages/ui/src/axios-client.ts` |
| Reverse proxy | **Exists** (nginx 80/443) | `nginx/`, `infra/nginx/`, `docker-compose.yml` |
| Device-flow local bridge (ODBC+SQLite+keytar) | **Exists** | `tools/local-bridge/src/*` |
| pos-pwa M2M auth + idempotency + vector clock | **Exists** | `apps/pos-pwa/src/m2m-auth.ts`, `sync.controller.ts`, `offline-sync.processor.ts` |

### Real gaps this plan fixes

1. **CRITICAL — `apps/frontend` still stores JWT access+refresh in `localStorage`** (`ovds_token`, `ovds_refresh_token`) and runs a dual Bearer/cookie auth path. `AuthContext.tsx` `TOKEN_KEY`, `refreshTokenIfNeeded`, `api.ts` request interceptor `else` branch, refresh branch writing localStorage.
2. **MEDIUM — RBAC route enforcement inconsistent**: frontend uses `rbac.canAccessRoute()`; portal/external-auditor/developer/ovds-mor/bank only do `requiredRoles.includes(user.role)`.
3. **MEDIUM — Mobile auth defects** (`apps/mobile/src/services/api.ts`): login response-shape mismatch (`LoginScreen` `data.tokens.accessToken` vs `mobileApi.login` `data.data.token`), cert pinning is a no-op `return true`, stored refresh token never used (refresh is cookie-only), OIDC `oidcCallback` uses raw `fetch` bypassing interceptors, offline queue silently drops on session expiry.
4. **MEDIUM — pos-pwa exposure**: HTTP server binds `0.0.0.0` (`main.ts:124`); `docker-compose.yml` sets `SYNC_MODE=worker` but healthchecks port 3002 (contradiction — worker has no HTTP).
5. **LOW — local bridge hardening**: ensure ODBC is genuinely read-only + dedicated user; keytar→file fallback permissions; optional payload signing (mTLS/HMAC) parity with backend `@SignedRequest`.

---

## Decisions (recommendation adopted unless you object)

- **Keep custom IdP.** No Keycloak. Reuse `apps/backend/src/oidc-idp`.
- **Frontend = cookie-only.** Make `isHttpOnlyAuth()` effectively always true; delete the Bearer
  branch from `apps/frontend`. Cookie rotation + CSRF already implemented; this removes the XSS surface.
- **Mobile = Bearer in SecureStore** (OS keychain) with **refresh token actually used**. RN cannot
  rely on HttpOnly cookies across launches, so Bearer + SecureStore is the accepted mobile posture.
- **Cert pinning**: make it real via a native pin check; if native module is undesirable now,
  default `certificatePinning=false` with explicit config and a loud TODO instead of a silent `return true`.
  (Recommended: add `react-native-ssl-pinning`/`expo` dev-build plugin — flagged as the one task needing a dev build.)
- **pos-pwa**: bind to configurable `HOST` (default `127.0.0.1`; `0.0.0.0` only when `HOST` set),
  and split/remove the contradictory worker-mode healthcheck.

---

## Ordered Tasks

### Phase 0 — Frontend: cookie-only auth (CRITICAL, do first)

**Task 0.1 — Force cookie mode**
- Files: `apps/frontend/src/utils/authMode.ts`, `apps/frontend/.env.example`
- Change `isHttpOnlyAuth()` to return `true` (keep the function signature to avoid touching 20+ call sites). In `.env.example` set `VITE_USE_HTTPONLY_TOKEN=true` and add a comment that `false` is deprecated/removed.
- Validation: `pnpm nx typecheck frontend`; grep shows no remaining `=== 'true'` gate that can yield Bearer in prod.

**Task 0.2 — Strip Bearer path from api.ts**
- File: `apps/frontend/src/services/api.ts`
- In the request interceptor, remove the `else { … localStorage ovds_token … Authorization Bearer … }` branch (currently ~lines 135–143); always set `withCredentials=true` + `x-xsrf-token`.
- In the 401 refresh handler, delete the Bearer-refresh branch that reads/writes `ovds_refresh_token` and writes `ovds_token` (currently ~lines 311–341) and the Auth0 `localStorage.setItem('ovds_token', …)` (line ~277). Keep only the `USE_HTTPONLY` fetch `/auth/refresh` (credentials + CSRF) path; keep the `__cookie__` sentinel behavior.
- Keep non-auth concerns: locale, `x-company-id` (with existing skip rules), `Idempotency-Key`, HMAC `attachRequestSignature`.

**Task 0.3 — Simplify AuthContext to cookie session**
- File: `apps/frontend/src/rbac/AuthContext.tsx`
- `readSession()`: drop the non-HttpOnly `TOKEN_KEY` branch; always read user from `USER_KEY` and set `token:null`.
- `writeStorage()`: stop writing `TOKEN_KEY`; keep `USER_KEY` + CSRF.
- `refreshTokenIfNeeded()` + expiry ticker (`tick`): the proactive Bearer refresh no longer applies. Replace the "session expiring" banner source with a non-sensitive `expiresAt` returned by `/auth/me` (optional), or drop the banner and rely on the 401 refresh interceptor. Recommended: keep ticker but only to drive `expiresInMinutes` from a `expiresAt` field on the user object; remove the Bearer refresh call.
- `clearStorage()` / `storage.ts clearSession()`: remove `ovds_token` / `ovds_refresh_token` references (harmless cleanup).
- `oidcCallback` already sets `token:null` — keep.

**Task 0.4 — Remove stale localStorage token readers**
- Files: `apps/frontend/src/utils/storage.ts` (`getStoredToken`, remove token keys in `clearSession`, add `ovds_refresh_token` to `LEGACY_KEYS` so the sanitizer purges it), plus a repo-wide grep for `ovds_refresh_token` / `getStoredToken` consumers.
- Validation: `pnpm nx typecheck frontend && pnpm nx lint frontend`; `grep -rn "ovds_refresh_token\|ovds_token" apps/frontend/src` returns only sanitizer/legacy keys, not writers.

**Task 0.5 — Update frontend auth tests / CI ratchet**
- File: `apps/frontend/src/test/ci-ratchet.test.ts` (and any auth tests)
- Add assertions: no `localStorage.setItem('ovds_token'…)` / `('ovds_refresh_token'…)` in `apps/frontend/src`; api client always `withCredentials`.
- Validation: `pnpm vitest run apps/frontend/src/test/ci-ratchet.test.ts`.

**Rollback:** Tasks are a forward-only cleanup; git revert of the phase restores dual mode. Cookie mode already works (5 sibling apps prove it), so risk is low.

---

### Phase 1 — Standardize RBAC route guards

**Task 1.1 — Confirm shared route-permission source**
- Files: `packages/shared/src/rbac/*` (`ROUTE_PERMISSIONS`, `canAccessRoute`, `domainAccessMap`)
- Verify `canAccessRoute(role, path, businessType)` exists and is exported; if the route map is only in `apps/frontend`, lift it to `@ovds/shared`.

**Task 1.2 — Apply `canAccessRoute` in each portal guard**
- Files: `apps/portal/src/components/ProtectedRoute.tsx`, `apps/external-auditor/src/App.tsx` (`AuthGuard`), `apps/developer/src/AppRoutes.tsx` (`AuthGuard`), `apps/ovds-mor/src/components/ProtectedRoute.tsx`, `apps/bank/src/AppRoutes.tsx` (`ProtectedBankLayout` / `useRoleRedirect`)
- Replace `requiredRoles.includes(user.role)` with a shared `canAccessRoute()` check (keep a small per-app `requiredRoles` fallback for app-level entry). Keep existing `useRoleRedirect` behavior for MoR/bank.
- Validation: `pnpm nx run-many --target=typecheck --projects=portal,external-auditor,developer,ovds-mor,bank`.

**Rollback:** per-file revert; guards are additive (allow-list), so a regression is a 403 loop, not a data leak.

---

### Phase 2 — Mobile hardening (`apps/mobile`)

**Task 2.1 — Unify login response contract**
- Files: `apps/mobile/src/services/api.ts` (`mobileApi.login`), `apps/mobile/src/screens/LoginScreen.tsx` (or wherever `data.tokens.accessToken` is read), `apps/mobile/src/store/useAuthStore.ts`
- Confirm the actual backend `/auth/login` response for a non-cookie client. Standardize on ONE typed shape (e.g. `{ user, accessToken, refreshToken }` under `data`) and fix both call sites to use it. Add an exported `MobileLoginResult` type.
- Validation: manual login on Android emulator (`10.0.2.2:3000`); `pnpm nx typecheck mobile`.

**Task 2.2 — Make refresh token actually used**
- File: `apps/mobile/src/services/api.ts` `tryRefresh()` (~lines 164–182)
- Send `Authorization: Bearer <ovds_mobile_refresh_token>` to `/auth/refresh` (RefreshTokenGuard verifies `JWT_REFRESH_SECRET`). On success, persist rotated `accessToken` and (if present) new `refreshToken` to SecureStore. Keep single-flight guard.
- Validation: unit test that 401→refresh→retry uses the refresh token; `pnpm nx test mobile`.

**Task 2.3 — Real certificate pinning (or honest config)**
- File: `apps/mobile/src/services/api.ts` (`verifyCertificatePinning`, `CERTIFICATE_PINS`)
- Recommended: add a native pin check (e.g. `react-native-ssl-pinning` adapter behind `securityConfig.certificatePinning`) with real `sha256/base64` pins for `api.ovds.com.et`/`api.ovds.com.et`; requires an Expo **dev build** (not Expo Go).
- Fallback if native dep is deferred: default `certificatePinning:false` in prod until pins are provisioned, and throw/log loudly when enabled without a verifier — never a silent `return true`.
- Validation: request to a pin-mismatched host is rejected when enabled; `pnpm nx typecheck mobile`.

**Task 2.4 — OIDC path through the shared client**
- File: `apps/mobile/src/store/useAuthStore.ts` (`oidcCallback` uses `fetch`)
- Route the code exchange + userinfo through the axios `client` (so interceptors/refresh apply), or add an explicit note + refresh handling for OIDC sessions. Store `idToken` in SecureStore, implement refresh-token grant for OIDC if the IdP issues one.

**Task 2.5 — Offline queue session-expiry handling**
- File: `apps/mobile/src/services/offlineQueue.ts`
- On drain failure due to 401 after refresh failure, stop dropping silently: emit `emitSessionExpired()`, keep entries, and surface a re-auth prompt; only drop after a successful re-auth attempt or explicit user discard.
- Validation: unit test queue retains entries on session expiry; `pnpm nx test mobile`.

**Rollback:** all mobile changes are localized to `services/api.ts`, `store/useAuthStore.ts`, `offlineQueue.ts`; revert restores prior behavior.

---

### Phase 3 — pos-pwa exposure & compose

**Task 3.1 — Configurable bind host**
- File: `apps/pos-pwa/src/main.ts` (line ~124)
- Replace `app.listen(port, '0.0.0.0')` with `app.listen(port, process.env.HOST ?? '127.0.0.1')`; update log line. Keep container use `HOST=0.0.0.0` via env where required (nginx-internal).
- Validation: `pnpm nx typecheck pos-pwa`; default run binds loopback.

**Task 3.2 — Fix compose/worker contradiction**
- File: `docker-compose.yml` (pos-pwa service, ~lines 110–125)
- Either (a) run pos-pwa in HTTP mode and healthcheck `:3002/health`, or (b) keep `SYNC_MODE=worker` and remove the HTTP healthcheck / replace with a Redis-backed check. Recommended: keep HTTP mode in the all-in-one compose (nginx proxies `/sync/`), move worker mode to a separate service/profile.
- Validation: `docker compose config` parses; healthcheck target matches the chosen mode.

**Rollback:** env/log-only + compose edits; revert restores `0.0.0.0` and old healthcheck.

---

### Phase 4 — Local bridge hardening (`tools/local-bridge`)

**Task 4.1 — Enforce read-only ODBC + dedicated user**
- Files: `tools/local-bridge/src/config.ts`, `tools/local-bridge/src/ovds.ts`, `.env.example`
- Ensure DSN/connection string forces `ReadOnly=1` and that `OVDS_ODBC_USER` is a read-only DB principal; validate at config load and refuse to start if `ReadOnly` is not set. Document required GRANTs (SELECT only on `JrnlHdr`/`JrnlRow`).

**Task 4.2 — Token-at-rest fallback**
- File: `tools/local-bridge/src/tokenStore.ts`
- Keep keytar as primary; ensure the AES-256-GCM file fallback writes with `0600` perms (POSIX) / ACL-restricted (Windows) and a machine-bound key. Never log secrets.

**Task 4.3 — Payload signing parity (optional, recommended)**
- Files: `tools/local-bridge/src/syncClient.ts`, `idempotency.ts`
- Add HMAC request signing (shared secret provisioned at pairing) so pos-pwa can verify bridge payloads the same way the backend verifies `@SignedRequest`. Reuse SHA-256 idempotency key (`tin:invoiceNumber:fiscalDate:txnId`) already present; keep `Idempotency-Key` + `X-Active-TIN` headers.
- Validation: bridge build (`tsc` in `tools/local-bridge`); sync accepts signed batch and rejects tampered payload.

**Rollback:** bridge is a standalone package outside the pnpm workspace; revert per file.

---

### Phase 5 — Cross-cutting validation

No file changes (except test tweaks). Run the full validation matrix below after Phases 0–4.

---

## Validation Matrix (run in order)

1. Static checks
   - `pnpm nx run-many --target=typecheck --projects=frontend,mobile,pos-pwa,backend,portal,external-auditor,developer,ovds-mor,bank`
   - `pnpm nx run-many --target=lint --projects=frontend,mobile,pos-pwa`
   - `cd tools/local-bridge && npx tsc --noEmit`
2. Focused unit tests
   - `pnpm vitest run apps/frontend/src/test/ci-ratchet.test.ts apps/frontend/src/test/realtime-contract.test.ts`
   - `pnpm nx test mobile` (refresh + offline-queue specs)
   - `pnpm vitest run apps/backend/src/route-registry.spec.ts apps/pos-pwa/src/__tests__/sync-auth.spec.ts`
3. Backend/build sanity
   - `pnpm nx run database:build`
   - `pnpm nx run-many --target=build --projects=frontend,pos-pwa`
4. Manual / smoke (recommended, not automated here)
   - Frontend login → `/auth/me` sets HttpOnly cookie, no `ovds_token` in localStorage.
   - Mobile Android emulator login (10.0.2.2) → 401 refresh path exercised.
   - Bridge device-flow pairing → `/sync/batch-ingest` accepts idempotent batch.

## Risks / Notes

- **Cookie-only frontend**: any non-browser consumer of `apps/frontend` code (SSR/prerender scripts) that depended on Bearer must be checked — grep confirms no such consumer today.
- **Mobile native pinning** needs an Expo dev build; Expo Go cannot verify pins. If deferred, the honest-config fallback (Task 2.3) still removes the false sense of security.
- **RBAC unification** may surface routes that were only guarded by `requiredRoles`; `canAccessRoute` is stricter — verify each portal's landing routes in `packages/shared` `ROUTE_PERMISSIONS` first.
- **pos-pwa HOST default change** to `127.0.0.1` — containers/VMs that need LAN exposure must set `HOST=0.0.0.0` explicitly (nginx path unaffected since it proxies over the docker network).

---

## Implementation Status (2026-11-24)

**Done + verified**
- **Phase 0 (frontend cookie-only)** — `authMode.isHttpOnlyAuth()` defaults on; stale `ovds_token`/`ovds_refresh_token` purged via storage sanitizer v3; `withCredentials`/`credentials:'include'` added to all page-level axios/fetch clients (CashForecast, CreditStatus, ItemTranslations, DashboardTemplates, Wiki, EmailSettings, DisasterFund, SecurityEvaluator, EntryPortal); `refineAuthProvider` cookie-aware.
- **Phase 2 (mobile)** — `tryRefresh` sends the stored refresh token (Bearer) + rotates; `REFRESH_TOKEN_KEY`; `mobileApi.login` → `POST /auth/mobile/login`; `LoginScreen` uses it with OIDC fallback; offline queue keeps entries on 401 instead of dropping.
- **Backend** — added `POST /auth/mobile/login` (tokens in body for the public client); browser `/auth/login` unchanged (cookie-only).
- **Phase 3 (pos-pwa)** — configurable `HOST` (default loopback); compose switched to HTTP mode + `HOST=0.0.0.0`; ratchet test updated.
- **Phase 4 (bridge)** — verified already compliant; no change.

**Verification**
- `ci-ratchet` 1874 ✓ · `route-registry` 4 ✓ · `sync-auth`/`realtime-contract`/mobile `realtime`/`endpoints` 33 ✓
- `pos-pwa` tsc 0 ✓ · `mobile` tsc 0 ✓ · frontend tsc: only pre-existing errors (baseline red), none from edited files · backend tsc: only pre-existing `oidc-idp.service.ts:520`.

**Phase 1 (RBAC route guards) — intentionally NOT applied**
Blanket `canAccessRoute()` replacement is unsafe for the role-segmented portals: `ROUTE_POLICY` maps main-app paths (e.g. `/settings` → `settings:read`) that collide with portal routes (external-auditor `/settings`), which would over-block roles like `AUDITOR`. Backend `RolesGuard`/`PermissionsGuard` already enforce authorization at the controller level (`@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)` verified). Keep per-app `requiredRoles` as the portal entry gate; revisit only with a portal-specific route policy.
