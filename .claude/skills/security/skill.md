---
name: nx-fullstack-security-and-ops
description: Architecture, security hardening, reverse proxy routing, API protection, and deployment instructions for an Nx monorepo (React + NestJS + Prisma) hosted on a Plesk server behind Cloudflare. Use this skill whenever configuring servers, writing NestJS security middleware, setting up Plesk Nginx rules, or optimizing performance and database safety.
---

# Full-Stack Security, Routing & Operations Skill (Nx + React + NestJS + Prisma on Plesk)

This document serves as the operational blueprint and AI agent instruction set for protecting, routing, and optimizing a full-stack web & mobile backend application built with **Nx**, **React**, **NestJS**, and **Prisma**, deployed on **Plesk** behind **Cloudflare**.

---

## 1. System Architecture & Traffic Flow

All incoming traffic must follow this strict defense-in-depth pipeline before reaching the core application or database:

1. **Edge Layer (Cloudflare):** DNS proxy enabled (Orange Cloud). Blocks DDoS, malicious bots, and geographic/IP threats via WAF. Caches static React assets.
2. **Server Firewall (Plesk Firewall / Fail2Ban):** Drops all unauthorized port traffic. Only ports `80` (HTTP), `443` (HTTPS), `8443` (Plesk Admin - restricted by IP if possible), and custom SSH port remain open.
3. **Reverse Proxy (Plesk Nginx):** Terminates SSL/TLS, enforces HTTPS, hides backend ports, and routes `/api/*` to the internal NestJS process while serving the compiled React SPA for all other routes.
4. **Application Layer (NestJS in Nx):** Validates DTOs, enforces rate limiting, checks JWT/API keys, sets secure HTTP headers (Helmet), and sanitizes inputs.
5. **Data Layer (Prisma ORM):** Uses parameterized queries to eliminate SQL injection, enforces connection pooling, and restricts database access to `localhost` (`127.0.0.1`).

---

## 2. Cloudflare Edge & Speed Configuration

When configuring or advising on Cloudflare for this project:
- **SSL/TLS Mode:** Set to **Full (Strict)** using a Cloudflare Origin Certificate installed in Plesk.
- **WAF & Bot Fight Mode:** Enable **Bot Fight Mode** and Managed Rulesets to block automated vulnerability scanners.
- **Caching & Speed:**
  - Enable **Brotli** compression and **HTTP/3 (with QUIC)**.
  - Set Cache Rules to bypass cache for `/api/*` (`Cache Level: Bypass`) and aggressively cache static React build artifacts (`/assets/*`, `*.js`, `*.css`).
- **Real Visitor IP Restoration:** Ensure Nginx restores the `CF-Connecting-IP` header so NestJS rate limiting and Plesk Fail2Ban see real client IPs rather than Cloudflare proxy IPs.

---

## 3. Plesk Server, Port & Nginx Reverse Proxy Rules

### Port & Firewall Hardening
- **Internal NestJS Port:** Bind NestJS strictly to `127.0.0.1:3000` (never `0.0.0.0`) so it cannot be bypassed directly via the server's public IP.
- **Database Port:** Bind PostgreSQL/MySQL strictly to `127.0.0.1` (`5432` or `3306`).
- **Fail2Ban in Plesk:** Activate jails for `plesk-panel`, `ssh`, `recidive`, and `nginx-badbots`.

### Plesk Additional Nginx Directives
In Plesk (**Domains > [Domain] > Apache & nginx Settings > Additional nginx directives**), disable Proxy Mode (serve static files directly with Nginx) and apply:

```nginx
# Restore Real IP from Cloudflare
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

# Security Headers
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;

# Route API requests to NestJS (Web + Mobile App Backend)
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
    
    # Timeouts & Payload Protection
    client_max_body_size 10M;
    proxy_read_timeout 60s;
}

# React Single Page Application (SPA) Routing
location / {
    try_files $uri $uri/ /index.html;
}

# Block hidden files (.env, .git, etc.)
location ~ /\. {
    deny all;
    return 404;
}
```

---

## 4. NestJS API Security & Speed Standards (Nx Backend)

Every NestJS application inside `apps/api` must implement the following safeguards:

1. **HTTP Security Headers (`helmet`):**
   - Enable `app.use(helmet())` in `main.ts` to protect against XSS, clickjacking, and MIME-sniffing.
2. **Strict CORS Policy:**
   - Restrict `app.enableCors()` explicitly to the production web domain(s) and mobile app schemes. Never use `origin: '*'`.
3. **Global Validation Pipe:**
   - Configure `new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` to strip unknown properties and prevent mass-assignment attacks.
4. **Rate Limiting (`@nestjs/throttler`):**
   - Apply global throttling (e.g., 100 requests per minute per IP) and stricter limits on authentication endpoints (`/api/auth/login`, `/api/auth/register` -> 5 requests per minute).
5. **Authentication & Authorization:**
   - Use short-lived JWT Access Tokens (15m) + HttpOnly Secure Refresh Tokens (for React web) or encrypted secure storage tokens (for mobile apps).
   - Enforce Role-Based Access Control (RBAC) via custom NestJS Guards.
6. **Compression & Caching:**
   - Enable gzip/brotli compression middleware or rely on Nginx/Cloudflare compression.
   - Use Redis (`@nestjs/cache-manager`) for caching frequent read-heavy API responses.

---

## 5. Prisma & Database Security Rules

- **Zero Raw SQL Injection:** Always use Prisma Client's typed methods. If `$queryRaw` is strictly necessary, use tagged template literals (`Prisma.sql`), never `$queryRawUnsafe`.
- **Least Privilege Database User:** The database user configured in `DATABASE_URL` must only have `SELECT`, `INSERT`, `UPDATE`, `DELETE` privileges on the application schema—never `SUPERUSER` or `DROP DATABASE` rights in production.
- **Sensitive Data Filtering:** Never return `passwordHash`, `refreshToken`, or internal secrets from Prisma queries. Omit sensitive fields at the service/DTO serialization layer.
- **Automated Off-Site Backups:** Schedule daily encrypted database dumps via Plesk Backup Manager to remote S3-compatible storage (e.g., Backblaze B2 or AWS S3).

---

## 6. React Frontend & Nx Monorepo Best Practices

- **Shared Types (`libs/shared/types`):** Share TypeScript interfaces and validation schemas (e.g., Zod or class-validator DTOs) between React and NestJS via Nx libraries to prevent API contract mismatches.
- **Environment Variables:** Never store secret API keys in React (`VITE_` or `NX_` public env vars). Only expose public endpoints and public keys.
- **XSS Prevention:** Avoid `dangerouslySetInnerHTML`. If rendering user-generated HTML is unavoidable, sanitize it with `DOMPurify`.
- **Production Build Optimization:** Build with `nx build web --configuration=production` and `nx build api --configuration=production` using Nx computation caching.

---

## 7. Deployment Checklist on Plesk (PM2 / Node.js)

1. Run `nx build api --configuration=production` and `nx build web --configuration=production`.
2. Deploy compiled React files (`dist/apps/frontend`) to the Plesk domain's `httpdocs/` directory.
3. Deploy compiled NestJS files (`dist/apps/api`), `package.json`, and `prisma/` schema to a directory **outside** `httpdocs/` (e.g., `/var/www/vhosts/ovds.com.et/api/`).
4. Run `npx prisma migrate deploy` and `npx prisma generate` on the server.
5. Manage the NestJS process using **PM2** (`pm2 start main.js --name "nx-api" -i max`) bound to `127.0.0.1:3000` with `pm2 startup` enabled.
6. Verify `.env` permissions are set to `chmod 600` and owned by the Plesk subscription user.
