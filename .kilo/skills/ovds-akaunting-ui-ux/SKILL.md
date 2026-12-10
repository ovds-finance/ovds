---
name: ovds-Ovds-ui-ux
description: Ovds-inspired UI/UX layout architecture for OVDS multi-sector finance platform. Use when designing, auditing, or refactoring frontend shell layouts, dual-rail sidebars, module navigation, route endpoints, or UI structure for any OVDS portal (frontend, portal, ovds-mor, bank, external-auditor, developer).
---

# OVDS Ovds-Inspired UI/UX Architecture

Apply this skill when building or auditing any OVDS frontend shell, sidebar, navigation, or route structure. The design Ovds 3.0's dual-rail architecture adapted for OVDS multi-sector finance/accounting/tax compliance.

## 1. UI/UX Layout Audit & Structural Fixes

### Issue → Fix Matrix

| UI/UX Issue | Root Cause | Ovds-Inspired Fix |
|---|---|---|
| Duplicate / Improper Headers | Rendering both global app navbar and page-level header | Remove global top bar entirely. Use single Contextual Page Header (64px, sticky top-0 z-20) inside `<main>` with: Page Title, Active Fiscal Year/Period Badge, Primary Action Button |
| Sidebar Misplacement & Overlap | `position: fixed` sidebars without matching margin-left or CSS Grid | CSS Grid/Flex Shell: `display: flex; min-height: 100vh; overflow-x: hidden`. Lock dual-rail sidebar to `flex-shrink: 0`, `<main>` occupies `flex: 1; min-width: 0` |
| Hidden / Cut-Off Menus | Unbounded sidebar height without independent vertical scrolling | Module Navigation: `height: 100vh; overflow-y: auto` with independent scrollbars. Company/Entity Switcher pinned `sticky top-0` |
| Overwhelming Sidebar Grouping | Dumping all links into one flat list | Enforce 2-Tier Hierarchy: Top-level module groups (max 8–10) with collapsible accordion sub-menus (max-depth: 2) + role-based permission pruning |
| Broken / Floating Footer | `position: fixed` or `absolute` footers overlapping tables/modals | Inline Main-Canvas Footer at bottom of `<main>` (`mt-auto py-4 px-6 border-t`) showing: OVDS Version, Active Fiscal Period Status, Tax external-auditor Sync Status |

### Shell CSS Pattern

```css
.shell { display: flex; min-height: 100vh; overflow-x: hidden; }
.utility-rail { width: 64px; flex-shrink: 0; height: 100vh; }
.module-sidebar { width: 240px; flex-shrink: 0; height: 100vh; overflow-y: auto; }
.main-canvas { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow-y: auto; }
```

## 2. Dual-Rail Shell Architecture (Three Zones)

### Zone A: Far-Left Utility Rail (64px, fixed 100vh)

Global actions independent of active company:

- **Top**: OVDS Brand Mark
- **Middle Utility Icons**:
  - Global Search (Cmd/Ctrl+K): Instant lookup across Digital Receipts, TINs, Invoices, Bills, Ledger entries
  - Quick Create (+): One-click modal triggers (New Digital Receipt, New Invoice, New Bill, New Journal Entry, Request Tax Clearance)
  - Favorites / Bookmarks: Pinned frequent pages
  - Notifications: Real-time alerts for MoT/MoR sync status, VAT filing deadlines, external auditor comments
- **Bottom Utility Icons**:
  - System Settings: Fiscal year rules, tax rates, digital signature certificates, uniform receipt templates
  - User Profile & Entity Roles: Switch between Individual, Private Enterprise, SME, Large Enterprise, Government, NGO workspaces

### Zone B: Company Navigation Sidebar (240px expanded / 0px collapsed)

- **Pinned Top Header**: Entity/Organization Switcher (active org name, TIN, Sector badge: Trade/Service/Manufacturing, Entity Type: Individual/Private/SME/Large/Gov/NGO)
- **Grouped Module Tree** (8–10 top-level groups, max depth 2):

| Module Group | Sub-Items | Sector & Compliance Purpose |
|---|---|---|
| 1. Dashboard | Executive Overview, Tax & Compliance Monitor, Inventory & Production KPIs | Multi-tab customizable widgets (Cash Flow, Receivables, Payables, VAT Payable, Budget Variance) |
| 2. Items & Production | Products & Services, Inventory & Warehouses, Bill of Materials (Manufacturing), Stock Count & Valuation | Unified catalog for Trade (goods), Service (billable hours/packages), Manufacturing (raw → finished goods) |
| 3. Sales & Digital Receipts | Digital Receipts (Uniform POS/E-Receipt), Invoices & Quotes, Credit Notes & Cancellations (Void/Revoke), Customers | Standardized digital receipts with auto VAT/Withholding + traceable Void/Revoke audit trails |
| 4. Purchases & Expenses | Bills & Purchase Orders, Digital Purchase Receipts, Debit Notes & Cancellations, Vendors & Suppliers | Supplier transactions, input VAT credits, verified purchase receipts |
| 5. Banking & Treasury | Bank & Cash Accounts, Transfers, Transactions & Reconciliation | Multi-bank balances, mobile money/gateway settlements, payment clearing |
| 6. Accounting & Double-Entry | Chart of Accounts, Journal Entries, General Ledger & Trial Balance, Assets/Liabilities & Equity Register, Fiscal Year Closing & Opening | Double-entry core, periodic/annual statements, physical inventory counts, year-end closing/opening |
| 7. Budgeting & Planning | Annual & Periodic Budgets, Budget Allocation & Revision, Budget vs. Actual Execution, Budget Closing & Rollover | Departmental/org budget ceilings, opening/closing cycles, variance tracking |
| 8. Tax, Clearance & External Sync | VAT & Tax Declarations (Monthly/Periodic), Tax Clearance Certificates, Direct Submissions (Revenue external-auditor / MoT&I), External Auditor Portal | Direct API/export pipelines to Revenue Authorities, Trade & Industry, External Auditors, real-time Clearance status |
| 9. Reports | Financial Statements (Balance Sheet, P&L, Cash Flow), Tax & VAT Summary Reports, Sector Activity Reports (Trade/Service/Factory), Audit Trail & Cancellation Log | Regulator-ready reports exportable in PDF, Excel, XML/JSON |

### Zone C: Main Workspace Canvas (flex: 1, min-width: 0)

- **Top Bar**: Breadcrumb + Page Title + Dashboard Tab Switcher (Overview | Tax & Compliance | Budget & Assets) + Add Widget button
- **Content Grid**: 12-column responsive CSS grid (`gap-6 p-6`), cards/widgets use uniform `p-5`, `rounded-xl`, consistent header typography
- **Bottom Footer**: Compact inline status bar (`h-12`) showing Active Fiscal Year, Sync Heartbeat, Support/Documentation links

## 3. End-to-End API & Route Endpoint Specification

Align frontend routes and backend REST APIs with Ovds's modular resource architecture:

| Module | Frontend Route | REST API Endpoint | Core Operations & Payload Focus |
|---|---|---|---|
| Workspace / Entity | `/companies` | `GET/POST /api/v1/entities` | Switch/manage entity profile (sector: trade\|service\|manufacturing, org_type: individual\|sme\|enterprise\|gov\|ngo, tin) |
| Dashboards | `/dashboards/:id` | `GET/POST /api/v1/dashboards` | Fetch/customize dashboard tabs and widget layouts |
| Digital Receipts | `/sales/digital-receipts` | `GET/POST /api/v1/sales/receipts`, `POST /api/v1/sales/receipts/:id/void` | Issue uniform digital receipt, compute VAT/taxes, process traceable Void with reason codes |
| Invoices & Bills | `/sales/invoices`, `/purchases/bills` | `GET/POST /api/v1/sales/invoices`, `GET/POST /api/v1/purchases/bills` | Full lifecycle: draft → issued → partial → paid → voided |
| Items & Stock Count | `/items`, `/items/stock-counts` | `GET/POST /api/v1/items`, `POST /api/v1/inventory/stock-counts` | Product/service catalog, manufacturing BOMs, periodic physical inventory reconciliation |
| Double-Entry & Assets | `/accounting/coa`, `/accounting/fiscal-close` | `GET/POST /api/v1/accounting/ledger`, `POST /api/v1/accounting/fiscal-periods/close` | Chart of Accounts, Asset/Liability register, automated Fiscal Year Closing/Opening carry-forward |
| Budget Lifecycle | `/budgets` | `GET/POST /api/v1/budgets`, `POST /api/v1/budgets/:id/close` | Create, approve, track execution, close, reopen periodic/annual budgets |
| Tax & Clearance | `/compliance/tax-filings`, `/compliance/clearance` | `POST /api/v1/compliance/tax/submit`, `GET/POST /api/v1/compliance/clearance` | Monthly/periodic VAT & tax submission to Revenue external-auditor, MoT&I reporting, Clearance certificate issuance |
| External Audit | `/compliance/audit-portal` | `GET /api/v1/audit/trail`, `POST /api/v1/audit/grant-access` | Read-only scoped auditor access, immutable transaction logs, uniform audit packages |

## 4. Implementation Checklist

1. **Delete Duplicate Headers**: Search layout wrapper (`AppLayout`/`MainLayout`) and remove any secondary navbar above `<main>`.
2. **Fix Sidebar CSS**: Outer shell uses `flex h-screen overflow-hidden`; sidebar uses `w-64 flex-shrink-0 overflow-y-auto`; content area uses `flex-1 flex flex-col overflow-y-auto`.
3. **Standardize Naming**: Rename all mixed/inconsistent labels to the English module names in Section 2 so route paths, sidebar items, and API endpoints match 1:1.

## OVDS Integration Notes

- OVDS has 17 ModuleApps (10 core + 7 app) — map ModuleApp navigation into Zone B groups above.
- Backend has 54 NestJS modules; REST endpoints should be organized by module group.
- Multi-tenancy: Entity/Organization Switcher in Zone B header drives `companyId`/`tenantId` scoping.
- RBAC: Role-based permission pruning on sidebar items using `@ovds/shared` Role constants.
- Frontend apps: `apps/frontend` (port 5174), `apps/portal` (4200), `apps/ovds-mor` (4201), `apps/bank` (4202), `apps/external-auditor` (4203), `apps/developer` (4204) — each should implement this shell pattern.
- Navigation is server-driven via `GET /nav/groups?companyId=` returning `NavTreeDto`.
- All hooks live under `src/hooks/` per OVDS convention.

