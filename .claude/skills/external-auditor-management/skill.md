---
name: external-auditor-management
description: Implements external auditor onboarding, scoped read-only access, time-bound audit engagements, and immutable audit logging across an Nx, React, NestJS, and Prisma monorepo. Use when building or modifying external audit features, auditor RBAC, audit trails, or temporary access controls.
---

# External Auditor Management Implementation Rules

Follow these architectural, security, and code standards when building or updating external auditor features in this Nx monorepo.

## 1. Monorepo & Library Boundaries (Nx)
Respect strict Nx module boundary rules (`@nx/enforce-module-boundaries`). Do not import backend Prisma types directly into React apps.

- `packages/shared/types`: Shared TypeScript interfaces, DTO shapes, and Enums (`AuditScope`, `AuditorStatus`, `EngagementStatus`).
- `packages/shared/validation`: Shared Zod schemas used by both NestJS validation pipes and React Hook Form.
- `apps/external-auditor`: NestJS feature module (`Controller`, `Service`, `Guards`, `Interceptors`, `Prisma` repository logic).
- `apps/frontend/src/pages/external-auditor`: React feature library (API hooks, Auditor Portal views, Admin Auditor Management UI).

## 2. Database & Prisma Standards (`schema.prisma`)
External auditors require strict isolation, time-bound access, and non-repudiation.

- **Separate Identity or Strict Flag:** Distinguish external auditors from internal staff using a dedicated `ExternalAuditor` profile linked to `User` (with `role = EXTERNAL_AUDITOR`).
- **Time-Bound Engagements:** Never grant indefinite access. Every auditor must belong to an `AuditEngagement` with `startDate`, `endDate`, `status` (`PENDING`, `ACTIVE`, `EXPIRED`, `REVOKED`), and `allowedScopes` (`String[]` or relation).
- **Soft Deletes Only:** Never perform hard deletes (`prisma.delete`) on auditor profiles, engagements, or audit artifacts. Use `revokedAt` and `revokedBy` timestamps.
- **Immutable Audit Logs:** Every read or export action performed by an external auditor must write to an append-only `AuditorAccessLog` table (`auditorId`, `engagementId`, `resourceType`, `resourceId`, `action`, `ipAddress`, `userAgent`, `timestamp`).

## 3. Backend Security & NestJS Implementation
Apply defense-in-depth at the controller and service levels.

- **Mandatory Guards:** Every endpoint accessible to external auditors MUST apply:
  1. `JwtAuthGuard`
  2. `RolesGuard` (`@Roles(Role.EXTERNAL_AUDITOR)`)
  3. `ActiveEngagementGuard` (verifies `now >= startDate && now <= endDate` and `status === 'ACTIVE'`).
- **Read-Only Enforcement:** External auditor endpoints must only use `@Get()` (and `@Post()` strictly for generating audit reports or submitting audit findings/queries). Never expose `PATCH`, `PUT`, or `DELETE` routes to auditor roles.
- **Tenant & Scope Isolation:** Always inject `engagementId` and `tenantId` from the verified JWT/Guard context into Prisma `where` clauses. Never trust client-supplied `tenantId` or `engagementId` parameters.
- **Automatic Activity Logging:** Apply `@UseInterceptors(AuditorActivityInterceptor)` on all auditor-facing controllers to automatically persist access logs to Prisma.
- **Data Redaction:** Strip PII or out-of-scope fields at the serialization layer using `class-transformer` (`@Exclude()`) or explicit Prisma `select` projections.

## 4. Frontend & React Implementation
Build a restricted, clear user experience for both internal compliance admins and external auditors.

- **Admin Management UI:**
  - Provide an engagement creation wizard: Auditor details -> Access window (Start/End dates) -> Granular scope checkboxes -> NDA/Terms acceptance requirement.
  - Display a real-time countdown/status badge for active engagements and a one-click **"Revoke Access Immediately"** button.
- **External Auditor Portal:**
  - Render a persistent top banner displaying the active `AuditEngagement` name, permitted scopes, and remaining access time.
  - Hide all navigation links, edit buttons, and settings menus outside the auditor's permitted scopes.
  - Watermark sensitive document previews and CSV/PDF exports with the auditor's email, IP, and timestamp.
- **State & Fetching:** Use TanStack Query with keys scoped to `['auditor', engagementId, ...]` so switching or revoking engagements immediately invalidates cached data.

## 5. Testing & Verification Checklist
Before completing any task in this domain, verify:
- [ ] Unit tests prove `ActiveEngagementGuard` rejects requests 1 second after `endDate` or when `status === 'REVOKED'`.
- [ ] Integration tests verify an auditor in `Engagement A` receives `403 Forbidden` when requesting resource IDs belonging to `Engagement B`.
- [ ] Every `GET` request made by an external auditor generates a corresponding row in `AuditorAccessLog`.
- [ ] `nx affected:lint` passes with zero module boundary violations.
