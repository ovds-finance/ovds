---
name: secure-coding-stack
description: Enforces end-to-end application, AI-assisted coding, and infrastructure security standards across an Nx monorepo (React, NestJS, Prisma) based on OWASP ASVS 5.0.0, MITRE CWE Top 25, NIST SSDF 1.1, OWASP AI Coding Guardrails, OWASP WSTG 4.2, SLSA 1.2, CIS Benchmarks, and STRIDE.
---

# Secure Coding Stack & AI Guardrails (Nx + React + NestJS + Prisma)

Apply these rules whenever generating, reviewing, or refactoring code across the monorepo.

---

## 1. Web App Security Requirements (OWASP ASVS 5.0.0)
- **Authentication & Sessions (NestJS):**
  - Enforce Argon2id or bcrypt (cost factor ≥ 12) for password hashing.
  - Store session/refresh tokens in `HttpOnly`, `Secure`, `SameSite=Strict` cookies; never store sensitive tokens in `localStorage` or `sessionStorage` in React.
  - Apply global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` in NestJS `main.ts`.
- **Access Control:**
  - Deny by default using global NestJS `Guards` (`JwtAuthGuard`, `RolesGuard`).
  - Verify resource ownership at the service/repository layer before mutating or returning records to prevent IDOR (Insecure Direct Object References).
- **Cryptography & Secrets:**
  - Never hardcode API keys, database URLs, or JWT secrets. Validate all environment variables at boot using `Joi` or `Zod` inside `@nestjs/config`.

## 2. Eliminate Top Code Weaknesses (MITRE CWE Top 25)
- **SQL & NoSQL Injection (CWE-89):**
  - Exclusively use parameterized Prisma Client methods (`findUnique`, `create`, `update`).
  - If `$queryRaw` or `$executeRaw` is strictly necessary, use tagged template literals (``Prisma.sql`...` ``). Never use `$queryRawUnsafe` or string interpolation.
- **Cross-Site Scripting — XSS (CWE-79):**
  - Rely on React's default JSX escaping.
  - Never use `dangerouslySetInnerHTML` unless sanitized first with `DOMPurify`.
- **Cross-Site Request Forgery — CSRF (CWE-352):**
  - Implement anti-CSRF tokens (e.g., Double Submit Cookie pattern) on all state-changing NestJS endpoints (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Path Traversal & File Uploads (CWE-22, CWE-434):**
  - Validate file MIME types via magic bytes (not file extensions), enforce strict size limits, and generate random UUID filenames before uploading to object storage.
- **Mass Assignment (CWE-915):**
  - Never pass raw `req.body` directly into `prisma.model.create({ data })` or `update({ data })`. Map explicit DTO properties only.

## 3. Secure Development Lifecycle (NIST SSDF 1.1)
- **Nx Workspace Boundaries (`eslint.config.mjs` / `.eslintrc.json`):**
  - Enforce `@nx/enforce-module-boundaries` so frontend React libraries (`scope:client`) cannot import backend NestJS or Prisma infrastructure libraries (`scope:server`, `scope:data-access`).
  - Isolate Prisma Client inside a dedicated `libs/server/data-access` library; never expose raw Prisma models directly to React clients—share only sanitized DTO interfaces via `libs/shared/contracts`.
- **Automated Verification Gates:**
  - Require `nx affected -t lint,test,build` plus static analysis (ESLint security plugins) and dependency auditing (`npm audit --audit-level=high`) before merging.

## 4. AI Coding Agent Guardrails (OWASP Secure Coding with AI)
- **Dependency Hallucination Prevention:**
  - Never install or import unverified packages. Verify every package exists in the official npm registry, is actively maintained, and has no known critical CVEs before adding to `package.json`.
- **No Security Bypass Shortcuts:**
  - Never disable CORS (`origin: '*'`), TLS verification (`NODE_TLS_REJECT_UNAUTHORIZED=0`), ESLint security rules, or TypeScript strict mode (`strict: true`) to resolve build errors.
- **Data Minimization in Logs & Errors:**
  - Never log PII, passwords, JWTs, or full request headers in NestJS interceptors/loggers. Return generic error messages to React clients while logging stack traces internally.

## 5. Web App Security Testing (OWASP WSTG 4.2)
- **Security Headers & CORS:**
  - Enable `helmet()` in NestJS with a strict Content Security Policy (CSP), `X-Frame-Options: DENY`, and `Strict-Transport-Security`.
  - Restrict CORS origins to explicit frontend domains loaded from environment configuration.
- **Rate Limiting & Abuse Prevention:**
  - Apply `@nestjs/throttler` globally, with stricter limits on authentication, password reset, and public mutation routes.
- **Security Integration Tests:**
  - Write Supertest e2e tests in NestJS verifying `401 Unauthorized` (unauthenticated), `403 Forbidden` (cross-tenant/unauthorized user), and `400 Bad Request` (malformed/extra DTO fields) on every protected controller.

## 6. Source & Build Integrity (SLSA 1.2)
- **Deterministic Builds:**
  - Always commit `package-lock.json` / `pnpm-lock.yaml` and run `npm ci` / `pnpm install --frozen-lockfile` in CI/CD pipelines.
  - Pin exact dependency versions or restrict ranges; pin GitHub Actions and Docker base images by immutable SHA256 digest.
- **Artifact Provenance:**
  - Build Nx production bundles (`nx build api --prod`, `nx build web --prod`) inside isolated, ephemeral CI runners with signed provenance attestations.

## 7. Infrastructure & Runtime Hardening (CIS Benchmarks)
- **Container & Node.js Hardening:**
  - Use multi-stage Dockerfiles with minimal, non-root base images (`node:22-alpine` or distroless) and run processes as a non-root user (`USER node`).
  - Strip `devDependencies` and Prisma CLI migration artifacts from the final runtime image where not needed.
- **PostgreSQL / Prisma Least Privilege:**
  - Use separate database roles: a restricted runtime role (`SELECT, INSERT, UPDATE, DELETE` only) for `DATABASE_URL` in NestJS, and a schema-owner role strictly for `prisma migrate deploy` during CI/CD.
  - Enforce SSL/TLS (`?sslmode=require`) on all database connections.

## 8. Threat Modeling (STRIDE)
Before implementing any new feature, endpoint, or Prisma schema change, evaluate and mitigate:
- **S — Spoofing:** How is caller identity cryptographically verified (JWT/session validation, webhook HMAC signatures)?
- **T — Tampering:** Are DTOs strictly validated, Prisma queries parameterized, and audit logs append-only?
- **R — Repudiation:** Are sensitive state changes (logins, role changes, exports, deletions) recorded with `actorId`, `timestamp`, `ipAddress`, and `correlationId`?
- **I — Information Disclosure:** Are sensitive Prisma fields (`passwordHash`, tokens, internal IDs) excluded via `select` or DTO serialization (`@Exclude()`)?
- **D — Denial of Service:** Are pagination limits (`take` capped, e.g., max `100`), query timeouts, payload size limits, and rate limiters enforced?
- **E — Elevation of Privilege:** Are RBAC/ABAC checks enforced on both the NestJS route guard and the underlying Prisma query filter?
