---
name: nx-fullstack-security-and-ops
description: Architecture, security hardening, reverse-proxy routing, API protection, and deployment for the OVDS Nx monorepo (React + NestJS + Prisma/MySQL) hosted on Plesk behind Cloudflare. Use whenever configuring servers or Cloudflare, writing NestJS security middleware/guards/throttling/CORS, setting Plesk Nginx directives, binding backend/database ports, restoring real client IPs, or preparing a production deployment. Source draft is .claude/skills/security/skill.md; AGENTS.md §1 and docs/all skill.md §12 win on any conflict.
---

# Full-Stack Security, Routing & Operations (Nx + React + NestJS + Prisma on Plesk)

Operational blueprint for protecting, routing, and deploying OVDS behind
Cloudflare → Plesk Nginx → NestJS → Prisma/MySQL. Adapted from the generic
draft in `.claude/skills/security/skill.md` to this repo's reality — where
the generic text and the code/AGENTS.md disagree, the code wins.

## OVDS reality map (generic draft → this repo)

| Generic draft | OVDS reality |
|---|---|
| `apps/api`, `nx build api/web` | `apps/backend` (port 3000, prefix `/api`), `apps/frontend` (5174) + portal 4200, ovds-mor 4201, bank 4202, external-auditor 4203, developer 4204, pos-pwa 3002. Use `pnpm nx <target> <app>` (pnpm only, never npm/yarn). |
| `app.use(helmet())` | Do **not** add helmet. `SecurityHeadersMiddleware` (`apps/backend/src/common/security-headers.middleware.ts`) already sets nonce CSP, HSTS, `X-Frame-Options: DENY`, CORP/COOP/COEP, Permissions-Policy, no-store on sensitive paths. Adding helmet/Nginx duplicates or downgrades it. |
| `app.enableCors()` inline | `CorsService` (`apps/backend/src/common/cors.service.ts`), wired in `main.ts`. Prod origins from `CORS_ORIGIN`/`ALLOWED_DOMAINS`; unset ⇒ rejects all origins. Never `origin: '*'`. |
| `@Throttle` from `@nestjs/throttler` directly | Only the wrapper in `apps/backend/src/common/throttle.decorator.ts`. A hand-rolled `SetMetadata('throttle_options', …)` is silently inert. |
| PostgreSQL (`5432`, `sslmode`) | Prisma/MySQL (`provider = "mysql"`, schema `packages/database/prisma/schema.prisma`). DB on `127.0.0.1:3306`. |
| One SPA behind one domain | Many SPAs: one subdomain/`httpdocs` per deployed portal app, each proxying `/api/` (and `/socket.io/`) to the same backend upstream. Mobile is not browser-CORS; it uses `API_URL`/`WS_URL` + Bearer token. |

## 1. Traffic flow (defense in depth, in order)

1. **Cloudflare edge:** DNS proxy (orange cloud) on; WAF Managed Rulesets +
   Bot Fight Mode; DDoS absorption. Cache: bypass `/api/*` **and**
   `/socket.io/*`; long-cache static build artifacts (`/assets/*`, `*.js`,
   `*.css`) with hashed filenames.
2. **SSL/TLS:** Cloudflare mode **Full (Strict)** with a Cloudflare Origin
   Certificate installed in Plesk. Never `Flexible` (Cloudflare→origin HTTP
   is spoofable/downgradable).
3. **Plesk firewall / Fail2Ban:** open only `80`, `443`, `8443` (Plesk,
   IP-restrict if possible), custom SSH. Jails: `plesk-panel`, `ssh`,
   `recidive`, `nginx-badbots`.
4. **Plesk Nginx:** terminates TLS, restores real IP, routes `/api/` +
   `/socket.io/` to `127.0.0.1:3000`, serves the SPA, blocks dotfiles.
5. **NestJS (`apps/backend`):** fixed middleware/guard order per AGENTS.md §1
   — do not reorder. Compression first (`main.ts:22`), then
   CookieParser → SecurityHeaders → SanitizeInput → TenantSubdomain → CSRF;
   guards: CustomThrottler → StatusCodeAbuse → ZoneIsolation →
   Permissions → ModuleSubscription → Roles.
6. **Prisma/MySQL:** parameterized queries only, connection pooling,
   DB bound to loopback.

## 2. Plesk Nginx directives (per deployed subdomain)

Domains → [domain] → Apache & nginx Settings → Additional nginx directives;
disable Proxy mode so Nginx serves static files directly.

```nginx
# Restore real visitor IP from Cloudflare (keep the full CF range list)
set_real_ip_from 173.245.48.0/20;
set_real_ip_from 103.21.244.0/22;
set_real_ip_from 103.22.200.0/22;
set_real_ip_from 103.31.4.0/22;
set_real_ip_from 141.101.64.0/18;
set_real_ip_from 108.162.192.0/18;
set_real_ip_from 190.93.240.0/20;
set_real_ip_from 188.114.96.0/20;
set_real_ip_from 197.234.240.0/22;
set_real_ip_from 198.41.128.0/17;
set_real_ip_from 162.158.0.0/15;
set_real_ip_from 104.16.0.0/13;
set_real_ip_from 104.24.0.0/14;
set_real_ip_from 172.64.0.0/13;
set_real_ip_from 131.0.72.0/22;
real_ip_header CF-Connecting-IP;
real_ip_recursive on;

# Static-serving headers only. The API's CSP/HSTS/X-Frame-Options:DENY come
# from SecurityHeadersMiddleware — do not re-add SAMEORIGIN etc. here or
# responses carry conflicting duplicates.
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;

# API → NestJS (global prefix 'api' is preserved by the /api/ upstream URI)
location /api/ {
    proxy_pass http://127.0.0.1:3000/api/;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_cache_bypass $http_upgrade;
    client_max_body_size 10M;
    proxy_read_timeout 60s;
}

# Realtime: Socket.IO gateways (e.g. namespace /realtime) use the default
# /socket.io/ path — outside /api/, so it needs its own upgrade location.
location /socket.io/ {
    proxy_pass http://127.0.0.1:3000/socket.io/;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 3600s;
}

# SPA fallback — one app per subdomain; never serve two portals from here
location / {
    try_files $uri $uri/ /index.html;
}

# Block hidden files (.env, .git, …)
location ~ /\.(?!well-known) {
    deny all;
    return 404;
}
```

Real-IP contract: with the block above, `$remote_addr` at the app is the
visitor. `main.ts` honors `TRUST_PROXY` only when set — in production set
`TRUST_PROXY=1` (exactly one hop: Cloudflare → Nginx). Never `true`/wide
trust behind Cloudflare: a client-supplied `X-Forwarded-For` would poison
rate-limit keys and audit IPs. Verify after deploy that throttler/audit
logs show visitor IPs, not Cloudflare edge IPs.

## 3. NestJS standards (already implemented — preserve, don't re-add)

- **Headers:** `SecurityHeadersMiddleware` + `app.disable('x-powered-by')`
  (`main.ts:15`). CSP `connect-src` extras via `CSP_EXTRA_CONNECT_SRC`.
- **CORS:** `CorsService` config — `CORS_ORIGIN` (+ legacy
  `ALLOWED_DOMAINS`) in prod, fixed dev origin list locally, credentials on,
  wildcard never. Socket.IO CORS is separate: `SOCKET_CORS` in
  `common/socket-cors.util.ts` — keep both allow-lists in sync.
- **Validation:** global pipe already exact (`main.ts:32-36`):
  `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`.
  Duplicate per-controller pipes must not fight it.
- **Throttling:** `ThrottlerModule` global default 100/min
  (`THROTTLE_TTL_MS`/`THROTTLE_LIMIT` env, `app.module.ts`), enforced by
  `CustomThrottlerGuard`; per-route limits only via
  `@Throttle(ttl, limit)` from `common/throttle.decorator.ts` (auth
  endpoints stricter, e.g. 5/min). Throttling auto-disables under
  `NODE_ENV=development|test`; e2e re-enables with
  `THROTTLE_FORCE_ENABLED=true` — never "fix" a local 429 by deleting limits.
- **Auth:** short-lived JWT access (15m) + HttpOnly/Secure refresh cookie
  (web) / secure-storage token (mobile); RBAC via `@Roles(...)` string
  literals from `@ovds/shared` (never the Prisma `Role` enum) + zone guard.
  Tenant `companyId` always from the authenticated context (AGENTS.md §1
  invariants 1–5 are regression-guarded — run the §5 ratchet after touching
  them).
- **Bind address:** `main.ts` binds `HOST` env if set, else `127.0.0.1`
  when `NODE_ENV=production`, else all interfaces (dev emulator/LAN).
  Production ingress is therefore Nginx-only by construction; keep the
  firewall closed on 3000/3306 as defense in depth regardless.
- **Compression/caching:** `compression()` first in `main.ts`; Cloudflare/
  Nginx handle static compression. Cache read-heavy responses server-side
  only where tenant-safe — never cache across tenants.
- **Install/setup:** production/staging must set `INSTALL_SECRET`;
  `POST /install/setup` checks it before creating SUPERADMIN.

## 4. Prisma & MySQL rules

- Typed Prisma methods only. `$queryRaw`/`$executeRaw` solely as tagged
  template literals (`Prisma.sql`); `$queryRawUnsafe` and string-built SQL
  are forbidden.
- Least privilege in MySQL: separate runtime user
  (`SELECT,INSERT,UPDATE,DELETE` on the app schema) for `DATABASE_URL` and
  schema-owner user for `prisma migrate deploy` in CI/CD only. No
  `SUPERUSER`/`DROP DATABASE` at runtime. Never commit the URL.
- Never serialize `passwordHash`, refresh tokens, or internals — exclude at
  service/DTO layer; `TaxSerializationInterceptor` conventions apply.
- After any schema change: `pnpm nx run database:build`, then typecheck
  consumers (AGENTS.md §4).
- Backups: daily encrypted dump via Plesk Backup Manager to remote
  S3-compatible storage (e.g. Backblaze B2), restore-tested.

## 5. React/Nx frontend rules

- Shared types/schemas via `@ovds/shared` / `packages/contracts` — no
  redeclared API shapes per app.
- Only public values in `VITE_*` env; secrets live server-side. Never add a
  secret to a client bundle to "make it work".
- No `dangerouslySetInnerHTML` on user content; DOMPurify if unavoidable.
- Production builds via Nx with computation caching (§6 below); verify the
  actual output dir in each app's `project.json` instead of assuming
  `dist/apps/<app>` (frontend currently declares `apps/public`).

## 6. Deployment checklist (Plesk + PM2)

1. From workspace root (pnpm only):
   `pnpm nx build backend`, `pnpm nx build <frontend-app>`,
   `pnpm nx run database:build`.
2. Copy the SPA build (output per that app's `project.json`) into the
   subdomain's `httpdocs/`.
3. Copy backend build (`dist/apps/backend`, entrypoint per
   `apps/backend/tsconfig.build.json` outDir), `package.json`, and
   `packages/database/prisma/` to a directory **outside** every `httpdocs`
   (e.g. `/var/www/vhosts/<domain>/api/`).
4. Server-side: `pnpm install --frozen-lockfile`,
   `pnpm exec prisma migrate deploy --schema=packages/database/prisma/schema.prisma`,
   `pnpm exec prisma generate --schema=packages/database/prisma/schema.prisma`.
5. Env outside `httpdocs`, `chmod 600`, owned by the Plesk subscription
   user: `DATABASE_URL` (runtime user), `NODE_ENV=production`,
   `HOST=127.0.0.1` (explicit, though production defaults to it),
   `PORT=3000`, `TRUST_PROXY=1`, `CORS_ORIGIN` (every deployed portal
   origin), `INSTALL_SECRET`, throttle limits if tuned.
6. PM2: `pm2 start <backend-entrypoint> --name "ovds-backend" -i max` +
   `pm2 startup`/`pm2 save`. Backend listens on loopback only (§3);
   firewall still keeps `3000` and `3306` closed externally.
7. Verify live: HTTPS redirect; `curl -I` shows app-set CSP/HSTS on `/api/*`
   and nosniff on static; `/api/*` uncached at Cloudflare; Socket.IO
   handshake (`/socket.io/?EIO=4&transport=websocket`) upgrades; logs show
   **visitor** IPs; dotfiles 404; `POST /install/setup` refuses without
   `INSTALL_SECRET`.
8. Regression ratchet (AGENTS.md §5) green before calling it done, plus
   `pnpm nx typecheck <app> && pnpm nx lint <app> && pnpm nx test <app>`
   for touched apps.
