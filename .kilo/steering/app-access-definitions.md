---
inclusion: auto
name: app-access-definitions
description: OVDS App Access Definitions — role-to-app mapping, permission gates, and feature flags for all 9 apps (Portal, Frontend, pos-pwa, ovds-mor, Bank, external-auditor, Mobile, Public, Backend)
---

# OVDS App Access Definitions

Single source of truth for **which roles can enter each app**, **what permissions they carry**, and **which feature flags gate premium modules**.

---

## App Roster & Ports

| App | Port | Type | Primary Audience |
|---|---|---|---|
| `apps/frontend` | 5174 | React ERP SPA | ADMIN, FINANCE, ACCOUNTING, HR, SALES, etc. |
| `apps/portal` | 4200 | React Taxpayer SPA | TAXPAYER, VERIFIED_TAXPAYER, GUEST_PENDING_VERIFICATION |
| `apps/ovds-mor` | 4201 | React MoR Dashboard | MOR_COLLECTOR, MOR_OFFICER, SUPERADMIN |
| `apps/bank` | 4202 | React Bank Portal | BANK_LIAISON, ADMIN, FINANCE, SUPERADMIN |
| `apps/external-auditor` | 4203 | React external-auditor Panel | AUDITOR, EXTERNAL_AUDITOR, COMPLIANCE, ADMIN |
| `apps/pos-pwa` | 3002 | NestJS Microservice | POS_SYNC_MACHINE, VERIFIED_POS_SYNC (M2M API key) |
| `apps/public` | — | Static Marketing | No auth (anonymous public) |
| `apps/mobile` | — | React Native | TAXPAYER, VERIFIED_TAXPAYER, GUEST_PENDING_VERIFICATION |
| `apps/backend` | 3000 | NestJS API | All roles (JWT-guarded API) |

---

## 1. Portal — `apps/portal` (Port 4200)

**Purpose:** Centralized taxpayer self-service SPA (www.ovds.com.et). Acts as a smart UI gatekeeper — delivering free common-core modules upon self-registration and conditionally unlocking premium modules after bank/API payment confirmation.

### Allowed Roles
- `TAXPAYER` — free-tier common core; initializes a Free-Tier Token on login
- `VERIFIED_TAXPAYER` — premium tier; bank/API payment unlocked
- `GUEST_PENDING_VERIFICATION` — read-only landing + `/portal/verify` only

### Role-Redirect Rule
`useRoleRedirect()` sends non-taxpayer roles to their correct app shell (e.g. `ADMIN` → `apps/frontend`, `MOR_OFFICER` → `apps/ovds-mor`).

### Free-Tier Common Core (Zero-Payment — no payment gate)
| Module | Taxpayer Permission | UI Behaviour |
|---|---|---|
| Sales Ledger (Outward Invoices) | `portal:read`, `portal:write` | Full CRUD: log, edit, and view invoices |
| Purchase Ledger (Bills/Expenses) | `portal:read`, `portal:write` | Full CRUD: upload and track expenses |
| Bank Records | `banking:read` | View, reconcile, and sync panels for standard accounts |
| Reports Engine | `reports:read` | Compile, generate, and download financial statements locally |
| VAT / TOT / WHT Filing | `vat:file`, `vat:invoice` | E-filing forms for standard compliance operations |
| Settings Panel | `settings:read` | Manage taxpayer profile metadata and localization |
| App Store | `apps:read` | Browse available add-on modules |
| Notifications | `notifications:read` | In-app notification inbox |

### Premium / Monetized Access (Pay-to-Unlock Pattern)
Feature key: `feature:portal-premium` (`FEATURE_PORTAL_PREMIUM`)

When `entitled = false`: route intercept → integrated checkout modal (bank transfer checkout or API payment hook).
When backend payment confirmation callback returns `entitled = true`: feature flag toggled to `true`, full CRUD for premium modules activated instantly via micro-frontend injection.

### Auditor Overlay (read-only)
When a user with `AUDITOR`, `EXTERNAL_AUDITOR`, or `MOR_COLLECTOR` role lands in the portal — all Save/Delete actions are hidden; data-lineage trackers and compliance flags are visible. Provides immutable review screens: high-visibility data grids showing raw entries, access logs, and system settings.

### Routes
| Path | Guard | Notes |
|---|---|---|
| `/login`, `/register` | GuestRoute | Public |
| `/forgot-password`, `/reset-password` | GuestRoute | Public |
| `/dashboard` | ProtectedRoute | Any authenticated |
| `/invoices`, `/payments`, `/expenses` | ProtectedRoute | Any authenticated |
| `/banking`, `/accounting`, `/reports` | `FINANCE_ROLES` | ADMIN, FINANCE, ACCOUNTING |
| `/tot-filing`, `/wht-filing` | `TAX_FILING_ROLES` | + TAXPAYER, VERIFIED_TAXPAYER |
| `/vat-filing`, `/vat-ledger` | ProtectedRoute | Any authenticated |
| `/app-store` | ProtectedRoute | Any authenticated |
| `/verification` | ProtectedRoute | GUEST_PENDING_VERIFICATION |
| `/portal/premium` | `portal:premium:unlock` | EntitlementGate |

### Key Architectural Benefits
- **Single Codebase, Unified Delivery:** Feature flags and user role arrays dictate exactly what components render on screen — one SPA delivers the entire suite.
- **Optimized Compliance Flows:** Taxpayers move from free data entry directly into payment or audit pathways without changing platforms.
- **Watertight Fraud Prevention:** All requests mirror strict token verification on the backend API to prevent unauthorized access; the frontend manages visibility only.

---

## 2. Frontend ERP SPA — `apps/frontend` (Port 5174)

**Purpose:** Full enterprise ERP for all internal company roles. 200+ routes across accounting, HR, tax, CRM, banking, compliance, IFRS, IoT, and administration.

### Allowed Roles
All roles except `TAXPAYER`, `MOR_COLLECTOR`, `MOR_OFFICER`, `POS_SYNC_MACHINE` (those are redirected to their own app shells via `getLoginRedirectForRole()`).

### Route Guard Stack
1. `AuthenticatedShell` — requires valid JWT
2. `ProtectedRoute({ path })` — calls `rbac.canAccessRoute(role, path)` against `ROUTE_POLICY`
3. `EntitlementGate({ featureKey })` — checks `FEATURE_KEYS` against `/monetization/check/:key`

### Key Permission → Section Mapping
| Section | Required Permission | Roles |
|---|---|---|
| Dashboard | `reports:read` | All authenticated |
| Sales | `invoices:read` | ADMIN, OVDS, FINANCE, ACCOUNTING, SALES |
| CRM | `crm:read` | ADMIN, FINANCE, SALES, CRM |
| Purchases | `bills:read` | ADMIN, OVDS, FINANCE, ACCOUNTING, PURCHASES |
| Inventory | `inventory:read` | ADMIN, OVDS, FINANCE, ACCOUNTING, SALES, PURCHASES |
| Banking | `banking:read` | ADMIN, OVDS, FINANCE, ACCOUNTING, BANK_LIAISON |
| Accounting/IFRS | `ovds:read` | ADMIN, OVDS, FINANCE, ACCOUNTING, AUDITOR |
| Tax & Compliance | `vat:read` | ADMIN, OVDS, FINANCE, ACCOUNTING, COMPLIANCE, AUDITOR |
| Reports | `reports:read` | Most roles |
| HR & Payroll | `employees:read` or `payroll:read` | ADMIN, HR, EMPLOYEE |
| Modules/IoT | `iot:read` | ADMIN, OVDS, DEVELOPER |
| Settings & Admin | `settings:read` | All authenticated |

---

## 3. POS-PWA — `apps/pos-pwa` (Port 3002)

**Purpose:** Critical bridge connecting physical POS terminals directly to the taxpayer's web application and the central regulatory database. Eradicates offline sales manipulation and shadow bookkeeping.

### Authentication
`M2mApiKeyGuard` — all write endpoints require a machine API key. The `tenantId` is always resolved from the authenticated key, **never from the request body** (tenant override via body is blocked at the guard layer).

### Core Security & Operational Controls

**1. POS Terminal Authorization & Onboarding**
- Taxpayer accesses a dedicated hardware management panel to generate a secure API token / handshake key for the physical POS device.
- Once paired, the POS terminal is marked `Authorized` in the central ledger, tracking its unique serial number, physical branch location, and operational MAC address.

**2. Real-Time Fraud Control & Automated QR Generation**
- The moment a transaction hits the POS, pos-pwa instantly pushes the raw transaction payload to the cloud database — the taxpayer **cannot** edit or delete this synced data.
- Upon receiving and validating the payload, the backend issues a compliance QR Code fed back to the POS for printing on the customer receipt. Customers and MoR inspectors can scan and instantly verify the invoice against the live government database.
- QR content is generated using a cryptographic hash containing the specific invoice ID, tax amount, and taxpayer TIN.

**3. Taxpayer Portal Visibility ("Received" vs. "Confirmed" Status)**
- **Received Reports:** Real-time ledger showing raw transactional data as it lands from POS terminals (pre-validation status).
- **Confirmed Reports:** Invoices that have passed automated validation checks, matched against active sales tax brackets, and been committed to the taxpayer's official monthly tax ledger.

**4. Auditor Oversight Interface**
- Auditors have high-privilege read-only access to view the exact time variance between when a POS transaction occurred and when it was synced to the cloud.
- Discrepancy flags are raised for disconnected POS terminals, missing transaction sequence numbers, or modified local logs.

### Endpoints & Scopes
| Endpoint | Method | Scope | Notes |
|---|---|---|---|
| `/sync/batch-ingest` | POST | `sync:write` | Accepts POS journal batch |
| `/sync/trigger` | POST | `sync:admin:flush` | Flush pending queue for tenant |
| `/sync/health` | GET | None | Unauthenticated liveness probe |

### Taxpayer UI Visibility (inside Portal / Frontend)
| Feature | Access Level | Guard |
|---|---|---|
| Terminal Pairing | `sync:terminal:pair` | TAXPAYER (free), VERIFIED_TAXPAYER (full) |
| Terminal Revoke | `sync:terminal:revoke` | ADMIN, VERIFIED_TAXPAYER |
| Sync Logs (Received) | `sync:logs:read` | All authenticated |
| Confirmed Reports | `sync:logs:read` | All authenticated |
| QR Code View | `sync:qr:read` | All authenticated |
| Audit Stream | `mor:audit:stream` | MOR_COLLECTOR, MOR_OFFICER only |
| Discrepancy Flags | `mor:audit:stream` | MOR_COLLECTOR, MOR_OFFICER only |

### Technical Access Mapping Matrix
| Feature / Action | Taxpayer Access | Auditor Access (MoR/External) | System Safeguard |
|---|---|---|---|
| POS Pairing & Device Tokens | Full CRUD (create, view, revoke terminal links) | Read-Only (view active paired device registries) | Tokens encrypted; revoking kills POS's ability to issue validated invoices |
| Synced Sales Logs | Read-Only (view and download; cannot edit/delete) | Read-Only + Flagging (can tag transactions for review) | Timestamped and signed; once `RECEIVED`, raw data becomes completely unalterable |
| "Confirmed" Reports | Read & Export (prepare monthly declarations) | Read & Verify (cross-match against declared taxes) | Discrepancies trigger automated fraud alert |
| QR Code Engine | Automated Pipeline (no manual adjustments) | System Verification (scan to validate authenticity) | Generated via cryptographic hash: invoice ID + tax amount + TIN |

### Premium Feature Gate
Feature key: `feature:srm-printing` (`FEATURE_SRM_PRINTING`) — required for SRM/Fiscal Printer driver integration (cryptographic handshake, receipt printing, Z-Report generation, IoT GPRS/4G transmission).

---

## 4. OVDS-MoR — `apps/ovds-mor` (Port 4201)

**Purpose:** Authoritative direct integration layer between the taxpayer's operational data and the Ministry of Revenues (MoR) database. Governs official tax compliance states, automated anti-fraud controls, and regulatory audit features.

### Allowed Roles
`MOR_COLLECTOR`, `MOR_OFFICER`, `SUPERADMIN`, `SPURADMIN`

### Route Guard
`ProtectedMorLayout` → `useRoleRedirect()` → `ProtectedRoute`. Non-MoR roles are redirected to their correct shell.

### Core Components & Constraints

**1. Taxpayer Access Boundaries**
- To activate the module, the taxpayer must upload MoR-issued digital certificates or API keys within web app settings. This marks the workspace as `Authorized` for direct e-filing.
- Tokens are encrypted at rest; revoked tokens instantly halt official invoice printing.

**2. Report Classification ("Received" vs. "Confirmed" by MoR)**
- **Received Reports:** Data segments, invoices, or Z-reports securely uploaded and queued for government submission.
- **Confirmed Reports:** Records that the Ministry of Revenues' servers have officially acknowledged, validated, and stamped. Once marked `Confirmed`, they become an **unalterable legal tax record**.

**3. Real-Time Fraud Control & Official QR Codes**
- Cryptographic Hardening: when a transaction passes through the OVDS-MoR pipeline, the backend communicates with the MoR server to return a unique official cryptographic signature.
- Tamper-Proof QR Provisioning: the web app generates a secure compliance QR Code embedded with the MoR's tracking token. Attempting to alter the sales amount later causes the public-facing QR code to flag a validation mismatch on inspection.
- QR content: combination of the taxpayer's TIN, invoice sequence, and tax totals.

**4. MoR Regulatory Audit Portal**
- **Continuous Auditing Node:** MoR inspectors inspect real-time transaction velocities and cross-check bank records against declared volumes at any time — no waiting for end-of-year filings.
- **System Lockout & Adjustments:** If MoR detects high-risk fraud markers, their access layer permits them to flag accounts for audit, push mandatory estimated tax assessments, or freeze the taxpayer's data-editing capability.

### Routes & Permissions
| Path | Required Permission | Notes |
|---|---|---|
| `/` (Dashboard) | `mor:read` | Overview of all taxpayer activity |
| `/taxpayers` | `mor:read` | Taxpayer registry |
| `/compliance/verify` | `mor:audit:stream` | Compliance review |
| `/compliance/pos-certificates` | `eims:certificates` | POS certificate approval |
| `/declarations` | `mor:submit` | Declaration pipeline |
| `/tin/validate` | `mor:credentials:write` | TIN validation portal |
| `/fraud-alerts` | `mor:audit:stream` | Real-time fraud flags |
| `/audit-trail` | `audit_logs:read` | Immutable audit log |
| `/vat-filings` | `vat:read` | VAT filing inspector |
| `/ledger/:tenantId` | `mor:audit:stream` | Per-taxpayer ledger audit |
| `/feature-flags` | `system:monitor` | Platform config (admin only) |
| `/monetization` | `system:monitor` | Subscription management |
| `/rbac` | `system:monitor` | Role management |

### Technical Access Mapping Matrix
| Feature / Data Entity | Taxpayer Permission | MoR Tax Collector Permission | Automated System Guard |
|---|---|---|---|
| MoR API Credentials & Tokens | Write-Once / Update (link or refresh TIN tokens) | Read & Verify (validates certificate authenticity) | Keys encrypted at rest; revoked tokens halt official invoice printing |
| "Received" Invoices / Logs | Read & Queue (view entries staged for submission) | Real-Time Stream View (spot-check active data streams) | Logs timestamped instantly; delayed unsubmitted logs trigger warnings |
| "Confirmed" Statements | Read & Export Only (cannot edit or delete historical data) | Full Audit Review (can freeze, adjust, or append notes) | DB record becomes completely immutable once MoR acknowledgment payload received |
| Anti-Fraud QR Core | Read & Display (print or render on customer receipts) | Scan & Cross-Match (verifies database integrity via mobile) | QR generated from: TIN + invoice sequence + tax totals |

### MoR Permission Tiers
| Role | Can View | Can Submit | Can Lock/Flag |
|---|---|---|---|
| `MOR_COLLECTOR` | ✅ | ✅ | ✅ (`mor:lockout:write`) |
| `MOR_OFFICER` | ✅ | ✅ | ✅ (`mor:lockout:write`) |
| `SUPERADMIN` | ✅ | ✅ | ✅ |

### Premium Feature Gate
Feature key: `feature:mor-live-api` (`FEATURE_MOR_LIVE_API`) — required for real-time IRN fetch + QR code generation via etax.mor.gov.et.

---

## 5. Backend — `apps/backend` (Port 3000)

**Purpose:** Centralized NestJS API serving all frontend apps. Acts as the Core Upgrade Engine — orchestrating global feature deployments, verifying multi-tenant application subscriptions, and managing automated rolling upgrades without breaking the core system architecture.

### Guard Stack (all controllers)
```
JwtAuthGuard → RolesGuard (@Roles('ADMIN', ...)) OR PermissionsGuard (@Permissions('resource:action'))
             → EntitlementGuard (@RequireEntitlement('feature:key'))   [premium endpoints only]
```

> ⚠️ **Critical Rule:** Always use string-literal role tokens in `@Roles(...)` decorators. Never import or use the native Prisma `Role` enum for application-level routing restrictions.

### Core Components

**1. Global Distribution Pipeline (Codebase Isolation)**
- The core codebase remains identical for all users. Access is gated using an Entitlements Database Layer.
- Global updates (performance optimizations) apply automatically; app-specific features are staged behind a locked registry until activated.

**2. Multi-Tenant Subscription Guard**
- **Free-Tier Common Core** (Sales, Purchase, Bank, Reports, Settings): installation webhook returns `Status: Success` instantly without checking account balances.
- **Premium Gateway Hooks:** installation routing engine verifies the tenant's payment status against ledger records. If unpaid, drops the request and throws `402 Payment Required` to the frontend.

**3. Asynchronous Notification Hub**
- New version releases publish an event to the messaging broker (Redis/RabbitMQ).
- Broker pushes an in-app banner or push notification: "A new upgrade is available. Click to apply updates safely."
- Non-blocking — avoids forced or jarring workspace changes.

**4. Safe Online Upgrades (Zero-Downtime Migration)**
When a taxpayer clicks "Install" or "Upgrade":
1. **Schema Evolution:** non-breaking database migration scripts update the tenant's isolated tables without locking the shared cluster.
2. **Feature Toggle Resolution:** tenant's application state switches from `Installed: false` to `Installed: true`, authorizing the frontend SPA to download and display new UI chunks.
3. A temporary database **restore point** is created before any schema change to protect accounting data.

### App Installation & Upgrade API
| Endpoint | Permission | Description |
|---|---|---|
| `GET /appstore/apps` | `apps:read` | App catalogue |
| `GET /appstore/apps/:id` | `apps:read` | Single app |
| `GET /appstore/installations` | `apps:read` | Installed apps for company |
| `POST /appstore/installations` | `apps:write` | Install / re-activate app |
| `PATCH /appstore/installations/:id/config` | `apps:write` | Update config |
| `DELETE /appstore/installations/:id` | `apps:admin` | Soft-disable |

### Platform Navigation API
| Endpoint | Description |
|---|---|
| `GET /platform/nav` | Returns role-filtered nav tree via `allowedSectionsForRole(role)` |

### Audit & Upgrade Log API
| Endpoint | Permission | Description |
|---|---|---|
| `GET /api/v1/apps/available` | `apps:read` | App catalog filtered by taxpayer profile and region |
| `POST /api/v1/apps/install` | `apps:write` | Trigger installation; blocked if premium token missing |
| `POST /api/v1/apps/upgrade` | `apps:write` | Accept notified update; creates restore point before schema change |
| `GET /api/v1/audit/logs` | `audit_logs:read` | Permanently stamped: who triggered, IP address, exact timestamp |

---

## 6. Bank — `apps/bank` (Port 4202)

**Purpose:** OVDS Bank Integration Portal. Handles payment approvals, receipts, and reconciliation for bank liaison staff. Supports Card-Based Payments, Digital & Mobile Payments, Bank Transfers, and internet banking integrations.

### Allowed Roles
`BANK_LIAISON`, `ADMIN`, `FINANCE`, `SUPERADMIN`, `SPURADMIN`

### Route Guard
Inline JWT decode of `bank_token` or `ovds_token` — checks `role` claim against `BANK_ROLES` set. Wrong role → `/forbidden`.

### Routes & Permissions
| Path | Required Permission |
|---|---|
| `/dashboard` | `bank:read` |
| `/payments` | `bank:payment:read` |
| `/payments/approve` | `bank:payment:approve` |
| `/receipts` | `bank:read` |
| `/reconciliation` | `bank:reconciliation:write` |

### Premium Feature Gate
Feature key: `feature:bank-advanced` (`FEATURE_BANK_ADVANCED`) — bulk payment approvals, multi-account sweep, automated AML flagging.

---

## 7. External Auditor — `apps/external-auditor` (Port 4203)

**Purpose:** External Auditor Admin Panel for AABE auditors, external auditors, and compliance officers. Covers three oversight roles:

- **Internal Auditors (In-Company):** Evaluate internal operations, financial reporting risk, and compliance rules. Focus: assessing internal control frameworks, finding operational inefficiencies, safeguarding assets, uncovering internal fraud. Primary loyalty: executive management and board of directors.
- **External Auditors (Independent Mediators):** Independent certified public accounting professionals who examine and state an unbiased opinion on financial statements. They act as neutral third-party mediators between company management and outside stakeholders (investors, lenders, regulators). Focus: substantively testing transaction trails, validating bank balances, checking inventory counts, ensuring accounting policies match legally accepted criteria.
- **AABE (Accounting and Auditing Board of Ethiopia):** Official government regulatory body governing, standardizing, licensing, and monitoring the accounting and auditing profession across Ethiopia. Focus: enforcing mandatory migration to IFRS/IPSAS, licensing certified public auditors, conducting audit quality practice reviews.
- **Tax Collectors / Revenue Tax Auditors:** Government officials from the Ministry of Revenue verifying whether a business's tax filing matches its true legal liabilities. Focus: reviewing income brackets, examining deductions, evaluating VAT collections, checking mandatory statutory provisions. Can look back up to 5 years.

### Allowed Roles
`ADMIN`, `AUDITOR`, `COMPLIANCE`, `SUPERADMIN`, `SPURADMIN`, `EXTERNAL_AUDITOR`, `FINANCE`

### Route Guard
`AuthGuard({ requiredRoles: EXTERNAL_AUDITOR_ROLES })` — uses `useAuth()` context. Unauthenticated → `/login` (saves return path to `sessionStorage`). Wrong role → `/forbidden`.

### Routes & Permissions
| Path | Required Permission | Notes |
|---|---|---|
| `/dashboard` | `external-auditor:read` | Overview |
| `/taxpayers` | `external-auditor:read` | Taxpayer registry (read-only) |
| `/taxpayers/:id` | `external-auditor:read` | Detail view |
| `/audit-engagements` | `external-auditor:audit:write` | Create/manage engagements |
| `/audit-findings` | `external-auditor:findings:write` | Log findings |
| `/compliance-checklists` | `external-auditor:compliance:write` | AABE checklist management |
| `/period-locks` | `external-auditor:period:lock` | Lock accounting periods |
| `/settings` | `external-auditor:read` | View-only settings |

### Auditor Access Levels
| Role | Engagements | Findings | Period Locks |
|---|---|---|---|
| `AUDITOR` | Write | Write | ❌ |
| `EXTERNAL_AUDITOR` | Write | Write | Write |
| `COMPLIANCE` | Write | Write | Write |
| `ADMIN` | Write | Write | Write |

### Oversight Framework Comparison
| Parameter | Internal Auditor | External Auditor | AABE | Tax Collector |
|---|---|---|---|---|
| Employed By | The Company Itself | Independent CPA Firm | Federal Government | Ministry of Revenue |
| Primary Audience | Management & Directors | Shareholders & Banks | Public & Profession | State Treasury |
| Standard Followed | Internal Policies | IFRS / ISA | Proclamations & Directives | Income Tax Proclamations |

### Premium Feature Gate
Feature key: `feature:external-auditor-advanced` (`FEATURE_external-auditor_ADVANCED`) — AABE period locks, engagement sign-off, and compliance checklist sign-off.

---

## 8. Mobile — `apps/mobile` (React Native, iOS & Android)

**Purpose:** Taxpayer companion app. Provides real-time data sync, mobile-first workflows (one-tap approvals, VAT filing), cross-platform support (iOS & Android), and biometric / cloud security (FaceID, fingerprint, MFA tokens).

### Delivery Methods
- **Responsive Web Access (Browser-Based):** Core web application automatically resizes and optimizes touch targets for mobile browsers (Chrome, Safari) — no installation required.
- **Dedicated Native App:** Downloaded from Apple App Store or Google Play; engineered to utilize smartphone hardware (push notifications, camera for scanning, offline local storage).

### Allowed Roles
`TAXPAYER`, `VERIFIED_TAXPAYER`, `GUEST_PENDING_VERIFICATION`
Any other role → `WrongRoleScreen` with sign-out button (prevents silent 403s).

### Key Mobile Features
- **Real-Time Data Sync:** Any action on mobile instantly updates the central database so desktop users see the change immediately.
- **Mobile-First Workflows:** Heavy desktop layouts compressed into actionable mobile tasks.
- **Cross-Device Agnosticism:** Operates seamlessly across iOS and Android.
- **Biometric Security:** FaceID, fingerprint scanning, and MFA tokens protecting corporate cloud databases.
- **No VPN Needed:** Users connect securely over the internet without complex network tunneling.
- **Zero Mobile Maintenance:** Security patches and upgrades deployed by OVDS vendor — no end-user action required.

### Navigation Structure
```
AuthStack → Login
AppTabs (BottomTab)
  ├── Dashboard
  ├── VatStack → VatFilingList → VatFilingDetail
  ├── TaxLiability
  └── More → MoreMenu / Notifications / WhtCertificates / Profile
```

### Permissions
| Screen | Required Permission |
|---|---|
| Dashboard | `portal:read` |
| VAT Filing | `vat:file` |
| Tax Liability | `vat:read` |
| WHT Certificates | `mobile:wht:read` |
| Notifications | `notifications:read` |
| Profile | `settings:read` |

### Deep Links
| URL | Screen |
|---|---|
| `ovds://login` | Login |
| `ovds://dashboard` | Dashboard |
| `ovds://vat/filings` | VatFilingList |
| `ovds://vat/filings/:id` | VatFilingDetail |
| `ovds://tax/liability` | TaxLiability |
| `ovds://notifications` | Notifications |
| `ovds://wht/certificates` | WhtCertificates |
| `ovds://profile` | Profile |

### Environment Variables (`apps/mobile/.env`)
| Variable | Description | Android Emulator | iOS Simulator |
|---|---|---|---|
| `API_URL` | NestJS backend endpoint | `http://10.0.2.2:3000` | `http://localhost:3000` |
| `APP_ENV` | Environment phase flag | `development` | `development` |
| `WS_URL` | WebSocket sync endpoint | `ws://10.0.2.2:3000` | `ws://localhost:3000` |

> ⚠️ Android Emulators route to the host machine via `10.0.2.2`. Using `localhost` on Android causes network failure.

---

## 9. Public — `apps/public`

**Purpose:** Static marketing and informational web application. Allows unregistered external users — customers, vendors, partners, or the general public — to interact with specific, restricted portions of the system without a paid user license or private login credentials.

### Access
Fully public — no guards, no roles, no permissions required. Anonymous users do not count toward the company's OVDS subscription user seats.

### Core Delivery Channels
- **Public-Facing Portals:** Dedicated web domains where outsiders track transactions or view history (e.g., vendor tracking an invoice, client viewing a project milestone).
- **Embedded Forms & Widgets:** Copy-and-pasteable code snippets hosted on a company's public website that funnel external data directly into the OVDS backend (contact forms, booking calendars, application portals).
- **Public Share Links:** Unique, read-only URLs generated by internal users to showcase specific documents, dashboards, or tracking pipelines externally (quotes, shipping tracking, public knowledge base articles).

### Key Engineering Safeguards
- **Strict Data Isolation:** External users can only see data directly tied to them — zero visibility into the broader database.
- **No-License Interaction:** Public users do not consume subscription seats.
- **Unidirectional or Capped Workflows:** Public users can submit or upload, but cannot delete files or modify system settings.
- **Captchas & Rate Limiting:** Automated security protocols prevent malicious bots from spamming forms or scraping company data.

### Features
- Landing page with links to all portal URLs
- Feature showcase cards for Portal, MoR, external-auditor
- QR code scan/verify widget (`public:qr:verify`)
- Pure static Vite build — no server-side rendering

---

## Cross-App Permission Quick Reference

| App Shell | Entry Permission | Write Permission | Admin Permission |
|---|---|---|---|
| Portal | `portal:read` | `portal:write` | `portal:premium:unlock` |
| Sync | `sync:read` | `sync:write` | `sync:admin:flush` |
| MoR | `mor:read` | `mor:submit` | `mor:lockout:write` |
| Bank | `bank:read` | `bank:write` | `bank:payment:approve` |
| external-auditor | `external-auditor:read` | `external-auditor:audit:write` | `external-auditor:period:lock` |
| Mobile | `mobile:access` | `vat:file` | — |
| Public | `public:access` | — | `public:qr:verify` |

---

## Adding a New App — Checklist

When adding a new app access definition, always touch **all five layers**:

1. **`packages/shared/src/rbac/permissions.ts`** — Add `resource:action` permission strings to the `Permission` union type
2. **`packages/shared/src/rbac/section-access.ts`** — Add a `__sec_<appname>` entry to `STATIC_SECTIONS` and add it to `ROLE_SECTION_ACCESS` for each applicable role
3. **`packages/shared/src/monetization.ts`** — Add a `FEATURE_<APPNAME>` key to `FEATURE_KEYS` if the app has premium-gated features
4. **`packages/shared/src/rbac/role-presets.ts`** — Add a named preset with `baseRole`, `extraPermissions`, and `appAccess` map entry
5. **`packages/shared/src/rbac/role-permissions.ts`** — Add the new permissions to the relevant `ROLE_PERMISSIONS` entries for each role that should have access
6. **`apps/backend/src/<module>/`** — Create NestJS module with `@Roles(...)` string literals (never Prisma enum)
7. **`packages/shared/src/rbac/route-policy.ts`** — Add route → permission mappings for all new paths

### Governance Model
The platform uses **Role-Based Access Control (RBAC)** — permissions are grouped into clean role profiles. You assign the role to a user, and they inherit all associated rules.

### Audit Trail Requirements
Every app access definition must outline how user activity is logged. When an internal user or external collector edits a record, the system permanently records: timestamp, user ID, IP address, and the exact data field altered to maintain compliance with AABE and MoR requirements.

### Data Tenancy Boundaries
Access visibility is restricted by whether a user can see all company data, only data belonging to their specific branch/department, or exclusively data assigned directly to them.

---

## Module Subscription Tiers (Ovds App Store Mirror)

`ModuleSubscriptionGuard` enforces these tiers on every request to a module-gated endpoint. The guard calls `ModuleRegistry.isEntitled(moduleName)` which checks the company's `subscriptionTier` against the module's `subscriptionTiers` array.

| Tier | Modules Included | Billing |
|---|---|---|
| `free` | common, auth, settings, sales, purchases, banking, items, reports, accounting, ledger | Always active |
| `starter` | + hr, projects | Paid |
| `professional` | + compliance, security, ovds (VAT declaration) | Paid |
| `enterprise` | + platform (App Store), maintenance | Paid |

### `installType: 'core'` (Protected — always on)
These modules cannot be disabled or deleted for any company (Ovds's `MODULE_PROTECTED` env):
- `accounting` (double-entry bookkeeping — the protected module)
- `auth`, `common`, `settings`, `sales`, `purchases`, `banking`, `items`, `reports`, `ledger`

### `installType: 'app'` (Per-company App Store)
These modules follow the paid activation pattern. `ModuleSubscriptionGuard` returns `403` if the company's tier doesn't include the module:
- `hr` (starter), `projects` (starter)
- `compliance` (professional), `security` (professional), `ovds` (professional)
- `platform` (enterprise), `maintenance` (enterprise)

### Feature Keys (used by EntitlementGate in frontends)
| Feature Key | Module | Description |
|---|---|---|
| `feature:portal-premium` | ovds | Portal premium VAT/compliance unlock |
| `feature:srm-printing` | pos-pwa | SRM/Fiscal Printer driver integration |
| `feature:mor-live-api` | ovds-mor | Real-time IRN fetch + QR via etax.mor.gov.et |
| `feature:bank-advanced` | bank | Bulk payment approvals, AML flagging |
| `feature:external-auditor-forensic` | external-auditor | Forensic accounting tools |

