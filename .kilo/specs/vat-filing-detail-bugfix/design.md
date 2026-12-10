# Vat Filing Detail Bugfix Design

## Overview

The OVDS mobile app's VAT Filing Detail screen (`VatFilingDetailScreen`) has three independent defects that together block a taxpayer from submitting a VAT filing on mobile, crash one entry path, and break the build's type-safety for the screen:

1. **Type mismatch** — the screen declares its route/navigation types against `MoreStackParams`, but the `VatFilingDetail` route lives in `VatStackParams`. This fails `pnpm nx typecheck mobile`.
2. **Deep-link crash** — the linking config maps `VatFilingDetail: 'vat/filings/:id'`, so deep/universal links supply only `{ id }`. The screen destructures `{ filing }` from `route.params` and reads `filing.status` / `filing.period` off the undefined object, throwing and crashing the screen (and the navigator header title reader crashes too).
3. **Submit targets the wrong backend model** — the VAT Filings list fetches the company-scoped ledger (`/vat/company-filings`, Prisma `VatFiling`, `@@map("vatfiling")`, keyed by `companyId` + `period`), but "Submit Filing" POSTs the filing's id to `/vat/structured/filings/:id/submit`, whose `VatFilingService.submitFiling` loads `VatFilingRecord` (`@@map("vat_filing_record")`, keyed by `tenantId`) by id — a different table, so the id is never found (404 "not found"). Even if it were found, that endpoint only transitions filings whose status is `DRAFT` or `PENDING_REVIEW`; the company-ledger filing carries `PENDING`, so it would be rejected (409 conflict). The screen shows "Submit Failed".

The fix is targeted and minimal: correct the import/types (C1), make the screen fetch-on-id with a loading/error state plus a backend single-filing GET (C2), and add a company-ledger submit endpoint that accepts `PENDING` and transitions to `FILED`, then point the mobile submit at it (C3). The structured declaration engine and `VatFilingRecord` workflow are left untouched.

## Glossary

- **Bug_Condition (C)**: The condition that triggers a defect. This spec covers three independent conditions C1 (typecheck), C2 (deep-link crash), and C3 (submit failure).
- **Property (P)**: The desired behavior once fixed, per requirement clause.
- **Preservation**: Existing behavior that must remain unchanged by the fix (mouse/tap flows, display, non-PENDING hiding, share, etc.).
- **VatFiling**: The company-scoped VAT filing ledger. Prisma model `VatFiling` (`@@map("vatfiling")`), keyed by `companyId` + `period`, free-text `status` (Prisma default `"DRAFT"`). Shared type `VatFiling` in `packages/shared/src/ovds/vat.types.ts` defines `status: 'PENDING' | 'FILED' | 'PAID'`. Served by `VatController` under `/vat` (the `company-filings` collection).
- **VatFilingRecord**: The tenant-scoped VAT *declaration* record. Prisma model `VatFilingRecord` (`@@map("vat_filing_record")`), keyed by `tenantId` + `countryCode` + `periodKey` + `status`, status vocabulary `DRAFT | PENDING_REVIEW | SUBMITTED | ACCEPTED | REJECTED | AMENDED`. Owned by `VatFilingService` and served by `VatDeclarationController` under `/vat/structured`. This is the WRONG model for the mobile submit.
- **VatStackParams**: Navigator param list (in `apps/mobile/src/navigation/index.tsx`) that actually declares `VatFilingDetail` with params `{ filing: VatFiling }`.
- **MoreStackParams**: A different navigator param list (More menu, Notifications, WHT Certificates, Profile) that does NOT declare `VatFilingDetail`. The screen wrongly imports it.
- **LINKING.config**: The deep-link configuration in `navigation/index.tsx` mapping `VatFilingDetail: 'vat/filings/:id'`, so external links pass `{ id }`, not `{ filing }`.
- **resolveCompany**: Helper in `VatController` that reads company scope from the `x-company-id` header first, then `req.user.companyId`. The mobile client (`apps/mobile/src/services/api.ts`) sets both the `Authorization` bearer and the `x-company-id` header (from `selectedCompanyId` in SecureStore).

## Bug Details

There are three distinct bug conditions. Each is specified independently because the defects are independent (a build with C1 fixed still has C2 and C3).

### Bug Condition C1 — Wrong navigator param-list type

The bug manifests at compile/type-check time. `VatFilingDetailScreen` imports `MoreStackParams` and types `RouteProp<MoreStackParams, 'VatFilingDetail'>` and `NativeStackNavigationProp<MoreStackParams, 'VatFilingDetail'>`. But `VatFilingDetail` is declared in `VatStackParams`, not `MoreStackParams`, so the route parameter and navigation objects are typed against the wrong stack and `pnpm nx typecheck mobile` fails.

**Formal Specification:**
```
FUNCTION isBugCondition_typecheck(screenModule)
  INPUT: screenModule of type VatFilingDetailScreen source
  OUTPUT: boolean

  RETURN screenModule.routeTypeParamList = 'MoreStackParams'
         AND 'VatFilingDetail' NOT IN keys(MoreStackParams)
         AND 'VatFilingDetail' IN keys(VatStackParams)
         AND typecheck(screenModule) FAILS
END FUNCTION
```

### Bug Condition C2 — Deep-link crash on missing filing object

The bug manifests at runtime when the screen is opened via a deep link / universal link that resolves to the VAT Filing Detail route carrying only a filing identifier. The linking config maps `VatFilingDetail: 'vat/filings/:id'`, so `route.params` is `{ id: string }` with no `filing`. The screen executes `const { filing } = route.params;` (yielding `filing === undefined`) and then reads `filing.status`, `filing.period`, etc., throwing `TypeError: Cannot read property 'status' of undefined`. The navigator header title reader `route.params.filing.period` in `VatNavigator` also throws.

**Formal Specification:**
```
FUNCTION isBugCondition_deeplink(input)
  INPUT: input of type route.params delivered to VatFilingDetailScreen
  OUTPUT: boolean

  RETURN ('filing' NOT IN input)            // e.g. input = { id }
         AND ('id' IN input)                 // deep link supplies only the id
         AND screenReadsFilingFields(input)  // dereferences filing.status / filing.period
         AND NOT fetchOnId(input)            // no backend fetch when only id present
         AND screenThrows(input)            // TypeError on undefined filing
END FUNCTION
```

### Examples (C2)

- Deep link `ovds://vat/filings/abc-123` → `route.params = { id: 'abc-123' }`. Expected: load filing `abc-123` from backend and render it (or show loading/error). Actual: `const { filing } = route.params` → `filing` undefined → `filing.status` throws → white screen / crash. Header title reader also throws.
- Universal link `https://api.ovds.com.et/mobile/vat/filings/abc-123` → same as above.
- Edge: deep link with a non-existent id → expected: clear error state ("Could not load filing"), not a crash.

### Bug Condition C3 — Submit targets the wrong backend model

The bug manifests when a taxpayer taps "Submit Filing" on a `PENDING` VAT filing loaded from the company filing ledger. The screen POSTs `filing.id` to `/vat/structured/filings/:id/submit`. That endpoint's `VatFilingService.submitFiling` loads a `VatFilingRecord` row by `{ id, tenantId }`. The `filing.id` belongs to the `vatfiling` table (company ledger), so it is never present in `vat_filing_record` → `NotFoundException("VAT filing ... not found for this tenant")` → mobile shows "Submit Failed". Even if a row with that id existed, the service only allows transitions from `DRAFT` / `PENDING_REVIEW`, and the company-ledger filing carries `PENDING`, so it would throw `ConflictException` → still "Submit Failed".

**Formal Specification:**
```
FUNCTION isBugCondition_submit(filing)
  INPUT: filing of type VatFiling loaded from /vat/company-filings (company ledger)
  OUTPUT: boolean

  RETURN filing.status = 'PENDING'
         AND submitEndpointPath(filing.id) = '/vat/structured/filings/' + filing.id + '/submit'
         AND submitEndpointModel = VatFilingRecord (tenantId-scoped, @@map("vat_filing_record"))
         AND filing.sourceModel = VatFiling (companyId-scoped, @@map("vatfiling"))
         AND filing.id NOT IN vat_filing_record.ids           // 404 "not found"
         AND 'PENDING' NOT IN ['DRAFT', 'PENDING_REVIEW']     // would 409 even if found
         AND submitFails(filing.id)
END FUNCTION
```

### Examples (C3)

- Taxpayer opens a `PENDING` filing from the list (`filing.id = 'F-001'` from `vatfiling`). Taps Submit. POST `/vat/structured/filings/F-001/submit`. Backend looks up `vat_filing_record` by `{ id: 'F-001', tenantId }` → none → 404 "VAT filing "F-001" not found for this tenant." → "Submit Failed".
- Hypothetical: if `vat_filing_record` happened to contain a row with id `F-001` in `DRAFT`, the company-ledger filing's `PENDING` status is irrelevant (different row); the structured row's `DRAFT` would transition, but that is the wrong record. The user's actual company-ledger filing stays `PENDING`.

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- Tapping a filing card in the in-app VAT Filings list must continue to open the detail screen with the full `VatFiling` object passed from the list, rendering the detail WITHOUT a network re-fetch for that common case.
- When the displayed filing has a status other than `PENDING`, the screen must continue to hide the "Submit Filing" action, so only `PENDING` filings offer submission.
- Tapping "Share Summary" must continue to open the device share sheet with the same text summary of the filing.
- The filing summary (output VAT collected, input VAT credit, net VAT payable), the important dates (filing period, due date, filed-at and created timestamps when present), and the status badge must render as before.

**Scope:**
All inputs that do NOT involve the three bug conditions should be completely unaffected by this fix. This includes:
- In-app list-to-detail navigation (passes `{ filing }`).
- Non-PENDING filings (no submit button, no submit call).
- Mouse/tap interactions on Share, status badge, and summary cards.
- The structured declaration engine (`/vat/structured/*`, `VatFilingRecord`, `VatFilingService`) must remain unchanged.

## Hypothesized Root Cause

Based on the bug analysis and the code, the most likely causes are:

1. **C1 — Copy/import mistake**: `VatFilingDetailScreen` was written by copying a screen from the More stack (or the import autocompleted to `MoreStackParams`). The screen needs `VatStackParams` because `VatFilingDetail` is declared there:
   - `navigation/index.tsx` declares `export type VatStackParams = { VatFilingList: undefined; VatFilingDetail: { filing: VatFiling } }`.
   - `VatFilingScreen` (the list) correctly imports `VatStackParams`; only the detail screen imports `MoreStackParams`.

2. **C2 — Linking/screen contract mismatch with no fetch fallback**: The deep-link config was added (`VatFilingDetail: 'vat/filings/:id'`) assuming the screen could be opened by id, but the screen and its param-list type assume `route.params` always carries `{ filing: VatFiling }` (an object). No code path fetches the filing when only `{ id }` is present, and there is no loading/error state. Compounding this, there is no backend endpoint that returns a single company-ledger `VatFiling` by id — `VatController` only has `GET company-filings` (list) and per-id operations for `lock`/`apportionment`, none of which return the full row as the shared `VatFiling` shape.

3. **C3 — Submit pointed at the structured declaration engine instead of the company ledger**: The mobile submit was wired to `ENDPOINTS.VAT_STRUCTURED.FILING_SUBMIT` (`/vat/structured/filings/:id/submit`), whose service loads `VatFilingRecord` by `tenantId`. The company-filing ledger (`VatFiling`, `vatfiling` table) has no submit endpoint at all — `VatController` exposes list, calculate, lock, and apportionment, but no "submit this company filing" action. There is also a status-vocabulary mismatch: the company ledger uses `PENDING` (shared type: `'PENDING' | 'FILED' | 'PAID'`) while the structured engine accepts only `DRAFT` / `PENDING_REVIEW`. Both must be reconciled by adding a company-ledger submit path that accepts `PENDING` (the taxpayer's ready-to-file state) and transitions it to `FILED`.

## Correctness Properties

Property 1: Bug Condition C1 — Screen type-checks against the correct navigator

_For any_ compile/type-check of the mobile app, `VatFilingDetailScreen` SHALL declare its `RouteProp` and `NativeStackNavigationProp` against `VatStackParams` (the param list that actually declares `VatFilingDetail`), so `pnpm nx typecheck mobile` succeeds with no type errors on this screen.

**Validates: Requirements 1.1, 2.1**

Property 2: Bug Condition C2 — Deep link with only `{ id }` loads the filing instead of crashing

_For any_ navigation to `VatFilingDetail` whose `route.params` contains `{ id }` and no `filing`, the fixed screen SHALL fetch the company-ledger filing by that id from the backend and render it (or present a clear loading state while fetching and a clear error state if the filing cannot be loaded), and SHALL NOT dereference an undefined `filing` object or throw.

**Validates: Requirements 1.2, 2.2**

Property 3: Bug Condition C3 — Submit a `PENDING` company-ledger filing succeeds

_For any_ `PENDING` company-ledger `VatFiling` that a taxpayer submits, the fixed submit path SHALL post the filing id to a company-ledger submit endpoint that operates on the same `VatFiling` model the filing was loaded from, accept the `PENDING` status, transition the filing to `FILED`, set `filedAt`, and return successfully (no "not found" / status-rejection error).

**Validates: Requirements 1.3, 2.3**

Property 4: Preservation — In-app list navigation performs no re-fetch

_For any_ navigation to `VatFilingDetail` whose `route.params` contains `{ filing }` (the full object from the list), the fixed screen SHALL render directly from the passed object and SHALL NOT issue a network request to fetch the filing.

**Validates: Requirements 3.1**

Property 5: Preservation — Non-PENDING filings hide the submit action

_For any_ displayed filing whose status is not `PENDING`, the fixed screen SHALL NOT render the "Submit Filing" button and SHALL NOT perform a submit call, preserving the prior behavior where only `PENDING` filings offer submission.

**Validates: Requirements 3.2**

Property 6: Preservation — Share Summary and detail rendering unchanged

_For any_ filing displayed on the fixed screen, tapping "Share Summary" SHALL open the device share sheet with the same text summary as before, and the filing summary (output VAT, input VAT credit, net VAT payable), important dates (period, due date, filed-at, created), and status badge SHALL render as before the fix.

**Validates: Requirements 3.3, 3.4**

## Fix Implementation

### Changes Required

The fix touches four files on the mobile side and adds two endpoints to one backend controller. No Prisma schema migration is required: `VatFiling.status` is a free-text `String` and already has `filedAt DateTime?`, so transitioning `PENDING → FILED` and setting `filedAt` reuses existing columns. No `@ovds/shared` type change is required: the shared `VatFiling.status` union already includes `FILED`.

#### Backend — `apps/backend/src/tax/vat.controller.ts` (VatController, `/vat`)

The company-filing ledger currently has a list (`GET company-filings`) and per-id mutation endpoints (`lock`, `apportionment`) but no single-filing GET and no submit. Add two endpoints on the same controller so the company ledger is self-sufficient for the mobile detail screen. Both use the existing `resolveCompany(h, req)` helper for company scope, so they work with the mobile client's `x-company-id` header / JWT.

1. **GET single company filing**:
   - `@Get('company-filings/:filingId')`
   - `@Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'AUDITOR', 'TAXPAYER', 'CLIENT')` (matches the list endpoint's roles so mobile taxpayers can reach it)
   - Load `prisma.vatFiling.findFirst({ where: { id: filingId, ...(cid ? { companyId: cid } : {}) } })`; throw `NotFoundException` if missing.
   - Map the Prisma row to the shared `VatFiling` shape (id, period, collected = outputVat, paid = inputVat, netPayable, status, dueDate, filedAt, createdAt). Return `{ success: true, data: <VatFiling> }`.

2. **POST submit a company filing**:
   - `@Post('company-filings/:filingId/submit')`
   - `@Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER')`
   - `@Body()` optional `{ notes?: string }`.
   - Load the filing by `id` + `companyId` (same `findFirst` pattern as `lockFiling`); throw `NotFoundException` if missing.
   - Accept the filing only when `status` is `PENDING` or `DRAFT` (the ready/allocable states of the company ledger). Reject a re-submission when `status` is already `FILED` or `PAID` with `ConflictException`.
   - Update: `status: 'FILED'`, `filedAt: new Date()`, `eTaxReference` left as-is, `notes` appended if provided. Return `{ success: true, data: <updated VatFiling> }`.
   - Note on route collision: the historical `/vat/filings` collision was with `/vat/structured/filings`. These new routes live under `/vat/company-filings/...`, a distinct segment, so they cannot collide with the structured engine's `/vat/structured/filings/...`.

   Rationale for `PENDING → FILED`: the shared `VatFiling.status` union is `'PENDING' | 'FILED' | 'PAID'`, and `FILED` is the natural terminal state for "the taxpayer has submitted/filed this period's return." `PAID` is reached later when the liability is settled, which is out of scope here.

#### Mobile — `apps/mobile/src/services/endpoints.ts`

Add two constants under the `VAT` (company-scoped ledger) group, alongside the existing `FILINGS_LIST`:

```ts
VAT: {
  ...
  FILING_GET:      (id: string) => `/vat/company-filings/${id}`,
  FILING_SUBMIT:   (id: string) => `/vat/company-filings/${id}/submit`,
},
```

Remove the reliance on `VAT_STRUCTURED.FILING_SUBMIT` for the mobile submit (leave the `VAT_STRUCTURED` block intact; it is used by other clients).

#### Mobile — `apps/mobile/src/navigation/index.tsx`

3. **Widen the `VatFilingDetail` param type** to a union so both entry paths are representable:

```ts
export type VatStackParams = {
  VatFilingList:   undefined;
  VatFilingDetail: { filing: VatFiling } | { id: string };
};
```

4. **Fix the navigator header title** so it does not crash when only `{ id }` is present. Replace the inline `route.params.filing.period` reader with a safe accessor (e.g. static `'VAT Filing Detail'` title, or `'filing' in params ? params.filing.period : 'VAT Filing'`). The screen already renders its own period header via `ScreenHeader`, so a static title is acceptable and safe.

#### Mobile — `apps/mobile/src/screens/VatFilingDetailScreen.tsx`

5. **Fix the type import (C1)**: change `import type { MoreStackParams }` to `import type { VatStackParams }`, and change `RouteT`/`NavT` to use `VatStackParams`:

```ts
type RouteT = RouteProp<VatStackParams, 'VatFilingDetail'>;
type NavT   = NativeStackNavigationProp<VatStackParams, 'VatFilingDetail'>;
```

6. **Resolve the filing source (C2)**: derive a normalized `filing: VatFiling | undefined` plus a `loading`/`error` state. Use a type guard on `route.params`:
   - If `'filing' in params`: use `params.filing` directly (no fetch — preserves 3.1).
   - Else (`{ id }` from a deep link): `useEffect` to `api.get<{ data: VatFiling }>(ENDPOINTS.VAT.FILING_GET(params.id))` and set `filing` from the response. Show a `LoadingSpinner` while loading and an `EmptyState`/error block if it fails or is absent. This removes the undefined dereference that caused the crash.
   - The submit/share handlers and the JSX read from the normalized `filing` only when it is defined (guard the render with the loading/error branches first).

7. **Fix the submit endpoint (C3)**: change `handleSubmit` to POST to `ENDPOINTS.VAT.FILING_SUBMIT(filing.id)` (the new company-ledger submit) instead of `ENDPOINTS.VAT_STRUCTURED.FILING_SUBMIT(filing.id)`. Keep the existing success alert, `navigation.goBack()`, and the error alert. The `filing.status !== 'PENDING'` early-return guard stays (preserves 3.2 and the submit button visibility).

## Testing Strategy

### Validation Approach

The testing strategy follows a two-phase approach: first, surface counterexamples that demonstrate each bug on the unfixed code, then verify the fix works correctly and preserves existing behavior. Because there are three independent defects, the exploratory phase is split into three.

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate each bug BEFORE implementing the fix. Confirm or refute the root cause analysis. If we refute, re-hypothesize.

**Test Plan**:

- **C1 (typecheck)**: Run `pnpm nx typecheck mobile` on the unfixed screen. Expected: type errors on `RouteProp<MoreStackParams, 'VatFilingDetail'>` (no such key). This confirms the wrong-param-list root cause.
- **C2 (deep-link crash)**: Mount `VatFilingDetailScreen` and drive navigation with `route.params = { id: 'abc-123' }` (simulating a deep link). Expected on unfixed code: `TypeError` reading `filing.status`; header title reader also throws. Confirms no fetch-on-id path.
- **C3 (submit 404)**: With a `PENDING` company-ledger filing `{ id: 'F-001', status: 'PENDING' }`, invoke `handleSubmit` on the unfixed screen and assert it POSTs to `/vat/structured/filings/F-001/submit`; against a backend where `F-001` exists only in `vatfiling`, assert a 404 response. Also assert that even a hypothetical `vat_filing_record` row with `status='PENDING'` would be rejected by `submitFiling` (status not in `['DRAFT','PENDING_REVIEW']`).

**Expected Counterexamples**:
- C1: `Property 'VatFilingDetail' does not exist on type 'MoreStackParams'`.
- C2: `Cannot read property 'status' of undefined` / `Cannot read property 'period' of undefined`.
- C3: 404 `"VAT filing "F-001" not found for this tenant."`; secondarily, a 409 `"Cannot submit filing in status "PENDING". Filing must be DRAFT or PENDING_REVIEW."` if the wrong-model row existed.

### Fix Checking

**Goal**: Verify that for all inputs where a bug condition holds, the fixed function produces the expected behavior.

**Pseudocode:**
```
// C1
ASSERT typecheck(VatFilingDetailScreen_fixed) SUCCEEDS

// C2
FOR ALL params WHERE isBugCondition_deeplink(params) DO
  render(VatFilingDetailScreen_fixed, params)
  ASSERT NOT throws
  ASSERT (filingLoadedFromBackend(params.id) OR loadingStateShown OR errorStateShown)
END FOR

// C3
FOR ALL filing WHERE isBugCondition_submit(filing) DO
  result := handleSubmit_fixed(filing)
  ASSERT submitCalledOn(ENDPOINTS.VAT.FILING_SUBMIT, filing.id)
  ASSERT result.success
END FOR
```

### Preservation Checking

**Goal**: Verify that for all inputs where a bug condition does NOT hold, the fixed function produces the same result as the original function.

**Pseudocode:**
```
FOR ALL params WHERE NOT isBugCondition_deeplink(params) DO   // i.e. params = { filing: VatFiling }
  ASSERT render(VatFilingDetailScreen_original, params) = render(VatFilingDetailScreen_fixed, params)
  ASSERT noNetworkFetchIssued(params.filing.id)
END FOR

FOR ALL filing WHERE filing.status != 'PENDING' DO
  ASSERT submitButtonHidden(VatFilingDetailScreen_fixed, filing)
  ASSERT noSubmitCallIssued(filing.id)
END FOR

// Share + rendering parity across all statuses
FOR ALL filing DO
  ASSERT handleShare_fixed(filing) = handleShare_original(filing)
  ASSERT summaryRendered(filing) = summaryRendered_original(filing)
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because it generates many filing objects across statuses and param shapes, catching edge cases manual tests miss and giving strong guarantees that non-buggy inputs are unchanged.

### Unit Tests

- `VatFilingDetailScreen` with `{ filing }` renders without a fetch and shows the summary, dates, status badge.
- `VatFilingDetailScreen` with `{ id }` triggers a fetch, shows a loading state, then renders; shows an error state on fetch failure.
- `handleSubmit` calls `ENDPOINTS.VAT.FILING_SUBMIT(filing.id)` (not the structured endpoint) for a `PENDING` filing and shows success.
- `handleSubmit` early-returns (no submit call) for a non-`PENDING` filing.
- Backend `GET company-filings/:id` returns the mapped `VatFiling`; 404 for unknown/other-company id.
- Backend `POST company-filings/:id/submit` transitions `PENDING` (and `DRAFT`) → `FILED` with `filedAt`; 409 for `FILED`/`PAID`; 404 for unknown id.

### Property-Based Tests

- Generate random `VatFiling` objects (varying period, amounts, status in `PENDING|FILED|PAID`) and assert that `{ filing }` navigation renders identically before/after the fix with no fetch.
- Generate random `{ id }` params and assert the fixed screen never throws and always reaches a loading/error/loaded state.
- Generate random `PENDING` filings and assert the submit always targets the company-ledger endpoint and succeeds; generate random non-`PENDING` filings and assert no submit is attempted.

### Integration Tests

- Full flow: list → tap card → detail renders from passed filing (no fetch) → Submit succeeds and navigates back, with the company-ledger filing now `FILED`.
- Deep-link flow: open `ovds://vat/filings/:id` → detail fetches by id → renders → Share Summary opens the share sheet.
- Status gating: a `FILED`/`PAID` filing opened by id renders without a Submit button.
- `pnpm nx typecheck mobile` passes across all changed files.
