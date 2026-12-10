# Implementation Plan: Vat Filing Detail Bugfix

## Overview

Fix three defects in the OVDS mobile app's VAT Filing Detail screen (`VatFilingDetailScreen`): (C1) the screen types its route/navigation against the wrong navigator param list and fails `pnpm nx typecheck mobile`; (C2) deep links pass only `{ id }`, so destructuring `{ filing }` crashes the screen; (C3) "Submit Filing" POSTs a company-ledger filing id to the structured declaration engine (`VatFilingRecord`, tenantId-scoped), which never finds it (404) and would reject its `PENDING` status anyway. The fix adds a company-ledger single-filing GET and a company-ledger submit endpoint (`PENDING → FILED`) on the backend, points the mobile client at them, widens the route param type to a union, and makes the screen fetch-on-id with loading/error states.

No Prisma migration is required: `VatFiling.status` is a free-text `String` and `filedAt DateTime?` already exists, so `PENDING → FILED` reuses existing columns. The structured declaration engine (`/vat/structured/*`, `VatFilingRecord`, `VatFilingService`) is left untouched.

## Task Dependency Graph

```json
{
  "waves": [
    ["1.1", "1.2", "3.1", "4.1"],
    ["2.1", "3.2"],
    ["5.1"],
    ["5.2"],
    ["6.1", "6.2"]
  ]
}
```

```
1.1 (GET company-filings/:id) ──┐
1.2 (POST company-filings/:id/submit) ─┤
                                       v
                              2.1 (endpoint constants)
                                  │
                  ┌───────────────┼───────────────┐
                  v               v               v
          3.1 (union param)  4.1 (type import)   (Phase 5 needs 2.1)
                  │               │
                  v               v
          3.2 (header title)  5.1 (fetch-on-id) ──> 5.2 (submit endpoint)
                                                       │
                                                       v
                                              6.1 (typecheck) ──> 6.2 (tests)

Phase 1 (backend) → Phase 2 (constants) → Phase 3 (nav types) & Phase 4 (screen types) → Phase 5 (screen behavior) → Phase 6 (verification)
```

Dependencies:
- 1.1 and 1.2 are independent of each other; both must precede 2.1 (constants reference their paths).
- 2.1 must precede 5.1 and 5.2 (they import the new constants).
- 3.1 must precede 3.2 (the header title fix reads the union param) and 5.1 (the screen branches on the union).
- 4.1 must precede 5.1 (the fetch branch is added to the type-correct screen).
- 5.1 must precede 5.2 (submit reads the normalized `filing` from 5.1).
- 6.1 and 6.2 run last.

## Tasks

### Phase 1: Backend — company-filing ledger single fetch + submit

- [x] 1.1 Add `GET company-filings/:filingId` to `VatController`
  - File: `apps/backend/src/tax/vat.controller.ts`
  - Add `@Get('company-filings/:filingId')` with `@Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'AUDITOR', 'TAXPAYER', 'CLIENT')` (matches the existing `getCompanyFilings` roles so mobile taxpayers can reach it).
  - Use the existing `resolveCompany(h, req)` helper for company scope. Load `this.prisma.vatFiling.findFirst({ where: { id: filingId, ...(cid ? { companyId: cid } : {}) } })`; throw `NotFoundException` if absent.
  - Map the Prisma row to the shared `VatFiling` shape: `{ id, period, collected: Number(outputVat), paid: Number(inputVat), netPayable: Number(netPayable), status, dueDate: dueDate?.toISOString(), filedAt: filedAt?.toISOString(), createdAt: createdAt?.toISOString() }`. Return `{ success: true, data }`.
  - Acceptance: a request with a valid id + company scope returns the filing; an unknown id returns 404; an id owned by another company returns 404.
  - Validates: Requirements 1.2, 2.2

- [x] 1.2 Add `POST company-filings/:filingId/submit` to `VatController`
  - File: `apps/backend/src/tax/vat.controller.ts`
  - Add `@Post('company-filings/:filingId/submit')` with `@Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER')` and `@HttpCode(HttpStatus.OK)`. Accept an optional `@Body() body: { notes?: string }`.
  - Load the filing by `id` + company scope (same `findFirst` pattern as `lockFiling`); throw `NotFoundException` if absent.
  - Accept only `PENDING` or `DRAFT` (the ready/allocable company-ledger states). If `status` is already `FILED` or `PAID`, throw `ConflictException('Filing already submitted')` to prevent re-submission.
  - Update: `status: 'FILED'`, `filedAt: new Date()`, and append `notes` if provided. Return the updated row mapped to the `VatFiling` shape (same mapper as 1.1).
  - Leave `VatDeclarationController` and `VatFilingService` (the structured engine / `VatFilingRecord`) untouched. The new route lives under `/vat/company-filings/...`, a distinct segment from `/vat/structured/filings/...`, so it cannot collide.
  - Acceptance: a `PENDING` filing becomes `FILED` with `filedAt` set and returns 200; a `DRAFT` filing also transitions to `FILED`; a `FILED`/`PAID` filing returns 409; an unknown id returns 404.
  - Validates: Requirements 1.3, 2.3

### Phase 2: Mobile — endpoint constants

- [x] 2.1 Add company-ledger endpoint constants for get and submit
  - File: `apps/mobile/src/services/endpoints.ts`
  - Under the `VAT` group (alongside the existing `FILINGS_LIST`), add:
    - `FILING_GET:    (id: string) => `/vat/company-filings/${id}`,`
    - `FILING_SUBMIT: (id: string) => `/vat/company-filings/${id}/submit`,`
  - Do NOT remove the `VAT_STRUCTURED` block (other clients may use it). The mobile submit will switch from `VAT_STRUCTURED.FILING_SUBMIT` to `VAT.FILING_SUBMIT` in task 5.2.
  - Acceptance: constants exist and resolve to the exact backend paths added in Phase 1.
  - Validates: Requirements 1.2, 1.3, 2.2, 2.3

### Phase 3: Mobile — navigation types

- [x] 3.1 Widen the `VatFilingDetail` param type to a union
  - File: `apps/mobile/src/navigation/index.tsx`
  - Change `VatFilingDetail` from `{ filing: VatFiling }` to `{ filing: VatFiling } | { id: string }` so both the in-app path and the deep-link path are representable.
  - Acceptance: `VatFilingScreen`'s `navigation.navigate('VatFilingDetail', { filing: item })` still type-checks, and a `{ id }` literal also type-checks against the route.
  - Validates: Requirements 1.1, 2.1, 2.2

- [x] 3.2 Make the navigator header title safe for the `{ id }` case
  - File: `apps/mobile/src/navigation/index.tsx`
  - Replace the inline `route.params.filing.period` reader in the `VatFilingDetail` screen `options` with a safe form that does not dereference a missing `filing` (e.g. a static `title: 'VAT Filing Detail'`, or `'filing' in params ? params.filing.period : 'VAT Filing'`). The screen already renders its own period via `ScreenHeader`, so a static title is acceptable.
  - Acceptance: opening the detail via `{ id }` no longer throws in the header title; `{ filing }` still shows a sensible title.
  - Validates: Requirements 1.2, 2.2

### Phase 4: Mobile — VatFilingDetailScreen type fix

- [x] 4.1 Fix the navigator param-list import/types in `VatFilingDetailScreen`
  - File: `apps/mobile/src/screens/VatFilingDetailScreen.tsx`
  - Change `import type { MoreStackParams } from '../navigation';` to `import type { VatStackParams } from '../navigation';`.
  - Change `type RouteT = RouteProp<MoreStackParams, 'VatFilingDetail'>;` → `RouteProp<VatStackParams, 'VatFilingDetail'>` and `type NavT = NativeStackNavigationProp<MoreStackParams, 'VatFilingDetail'>;` → `...<VatStackParams, 'VatFilingDetail'>`.
  - Acceptance: `pnpm nx typecheck mobile` passes with no errors on this screen (this is the C1 fix and is independently verifiable before the behavior changes).
  - Validates: Requirements 1.1, 2.1

### Phase 5: Mobile — deep-link fetch + submit fix

- [x] 5.1 Resolve the filing from either `{ filing }` or `{ id }` with loading/error states
  - File: `apps/mobile/src/screens/VatFilingDetailScreen.tsx`
  - Read `route.params` and branch on a type guard:
    - If `'filing' in params`: use `params.filing` directly and do NOT fetch (preserves 3.1).
    - Else (`{ id }` from a deep link): add `useEffect` to `api.get<{ data: VatFiling }>(ENDPOINTS.VAT.FILING_GET(params.id))` and store the result in local state.
  - Add `loading` and `error` states. Render a `LoadingSpinner` while fetching and an `EmptyState`/error block if the fetch fails or the filing is absent. Only render the summary/dates/actions once a `filing` is defined.
  - Update `handleSubmit`/`handleShare` and the JSX to read from the normalized `filing` (guarded), so no undefined dereference can occur.
  - Acceptance: navigating with `{ id: 'abc-123' }` fetches and renders the filing (or shows loading/error) without throwing; navigating with `{ filing }` renders immediately with no network request.
  - Validates: Requirements 1.2, 2.2, 3.1

- [x] 5.2 Point "Submit Filing" at the company-ledger submit endpoint
  - File: `apps/mobile/src/screens/VatFilingDetailScreen.tsx`
  - In `handleSubmit`, replace `ENDPOINTS.VAT_STRUCTURED.FILING_SUBMIT(filing.id)` with `ENDPOINTS.VAT.FILING_SUBMIT(filing.id)`. Keep the `if (filing.status !== 'PENDING') return;` guard, the success alert, `navigation.goBack()`, and the error alert unchanged.
  - Acceptance: submitting a `PENDING` filing POSTs to `/vat/company-filings/:id/submit`, the backend returns success, the screen shows "Success" and navigates back; non-`PENDING` filings never reach the POST.
  - Validates: Requirements 1.3, 2.3, 3.2

### Phase 6: Verification

- [x] 6.1 Type-check the mobile app
  - Run `pnpm nx typecheck mobile` from the workspace root `C:\xampp\htdocs\ovds`.
  - Acceptance: command exits 0 with no type errors (confirms C1 and that the union param type, fetch state, and submit change are all type-safe).
  - Validates: Requirements 1.1, 2.1

- [x] 6.2 Run relevant unit/integration tests
  - Add/extend tests per the design Testing Strategy: screen rendering for `{ filing }` (no fetch) and `{ id }` (fetch + loading/error); `handleSubmit` targets `VAT.FILING_SUBMIT`; non-`PENDING` hides submit; backend `GET`/`POST company-filings/:id` behaviors (200/404/409).
  - Run the project's test command (e.g. `pnpm nx test backend` and the mobile test command as applicable) with a single-run flag (no watch mode).
  - Acceptance: new and existing tests pass.
  - Validates: Requirements 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4

## Notes

- **No Prisma migration**: `VatFiling.status` is a free-text `String` (Prisma default `"DRAFT"`); the shared `VatFiling.status` union is `'PENDING' | 'FILED' | 'PAID'`. The submit transition `PENDING → FILED` and setting `filedAt` reuse existing columns, so no schema change or migration is needed.
- **Structured engine untouched**: The fix intentionally does not modify `VatDeclarationController`, `VatFilingService`, or `VatFilingRecord`. Those serve the tenant-scoped MoR declaration workflow and are a separate data model.
- **Route collision safety**: New backend routes live under `/vat/company-filings/...`, a distinct segment from the structured engine's `/vat/structured/filings/...`, avoiding the historical `/vat/filings` collision noted in `VatController`.
- **Status reconciliation**: The PENDING-vs-DRAFT/PENDING_REVIEW mismatch is resolved by giving the company ledger its own submit endpoint that accepts `PENDING` (and `DRAFT`) and transitions to `FILED`, rather than reconciling the two status vocabularies (which would conflate two independent models).
- **Long-running commands**: Do not run dev servers or watch-mode tests as part of verification. Use single-run commands (e.g. `vitest --run`); run `pnpm nx serve ...` manually if a live server is needed.
