# OVDS Payment Process — Systematic Arrangement

> Source: `docs/eeu boot.md` (Ethiopian Electric Utility self-service spec)  
> Applies to: all bills and invoices payment orders across the OVDS monorepo  
> Last updated: December 2026

---

## 1. Payment Document Hierarchy

The OVDS platform handles two parallel payment directions. The EEU spec maps cleanly to both.

| Direction | Document | Prisma Model | Status Field |
|-----------|----------|-------------|--------------|
| **Inbound** (customer pays you) | Sales Invoice | `Invoice` | `InvoiceStatus` enum |
| **Outbound** (you pay vendor) | Vendor Bill | `Bill` | String: `DRAFT \| PENDING \| PARTIAL \| PAID` |
| **Tax liability** | VAT Declaration | `TenantVatDeclaration` | `DeclarationStatus` |
| **Batch vendor payments** | Payment Batch | `PaymentBatch` | `BatchStatus` enum |

---

## 2. Invoice (Accounts Receivable) Payment Order

```
1. DRAFT          ← Invoice created (GL posted: DR AR / CR Revenue / CR VAT)
2. SENT           ← Sent to customer
3. PENDING        ← Awaiting payment
4. OVERDUE        ← Past due date (auto-flagged by InvoiceSchedulerService cron)
   │
   ├─ PARTIAL     ← Partial payment received (InvoicePayment row created)
   │
   └─ PAID        ← Full payment received
                     GL posted: DR Cash/Bank (1100) / CR AR (1200)
                     PaymentEventListener fires settlement notification
```

### Payment Recording Endpoints (Invoices)

| Step | Method | Endpoint | Service Method |
|------|--------|----------|---------------|
| Record manual payment | `POST` | `/sales/invoices/:id/payments` | `SalesService.recordPayment()` |
| Quick mark-paid | `POST` | `/sales/invoices/:id/mark-paid` | `SalesService.markPaid()` |
| Portal customer-facing | `POST` | `/ovds/invoices/:id/payments` | `OvdsController` → Prisma |
| Telebirr initiate | `POST` | `/payments/telebirr/initiate` | `TelebirrService.initiatePayment()` |
| Telebirr callback | `POST` | `/payments/telebirr/callback` | `PaymentEventListener.handlePaymentCompleted()` |
| Telebirr webhook | `POST` | `/payments/telebirr/webhook` | `PaymentEventListener.handleTelebirrWebhookEvent()` |

### Payment Methods (Invoices)

| Method Constant | Description |
|----------------|-------------|
| `CASH` | Direct cash collection |
| `BANK_TRANSFER` | Bank EFT / wire |
| `CHAPA` | Chapa gateway (Telebirr, CBEBirr, Amole, etc.) |
| `TELECOM` | Direct Telebirr / ETB mobile |
| `MOBILE_MONEY` | Other mobile wallets |

---

## 3. Bill (Accounts Payable) Payment Order

```
1. DRAFT          ← Bill entered (no GL yet)
2. PENDING        ← Approved for payment
                     GL posted: DR Expense (5000) / DR VAT-Input (1320) / CR AP (2100)
   │
   ├─ PARTIAL     ← Partial BillPayment recorded
   │
   └─ PAID        ← Full payment made
                     GL: DR Accounts Payable (2100) / CR Cash/Bank (1100)
```

### Payment Recording Endpoints (Bills)

| Step | Method | Endpoint | Service/Controller |
|------|--------|----------|-------------------|
| Record individual payment | `POST` | `/ovds/bills/:id/payments` | `OvdsController` → `BillPayment.create()` |
| Old vendor payment (legacy) | `POST` | `/purchases/payments` | `PurchasesService.createVendorPayment()` → `VendorPayment` ⚠ |
| Payment run proposal | `GET` | `/treasury/supplier-payment-run/proposal` | `SupplierPaymentRunController` |
| Create payment batch | `POST` | `/treasury/supplier-payment-run/batches` | `SupplierPaymentRunController` |
| Approve batch | `PATCH` | `/treasury/supplier-payment-run/batches/:id/approve` | `SupplierPaymentRunController` |
| Submit batch | `PATCH` | `/treasury/supplier-payment-run/batches/:id/submit` | `SupplierPaymentRunController` |
| Record batch payments | `POST` | `/treasury/supplier-payment-run/batches/:id/record-payments` | `SupplierPaymentRunController` |

> ⚠ **Deprecation note:** `VendorPayment` model and `createVendorPayment()` write to the legacy table.
> New code must use `BillPayment` via `POST /ovds/bills/:id/payments`.
> The deprecated `Payment` model is likewise frozen — no new writes.

---

## 4. Supplier Payment Batch Lifecycle (BatchStatus state machine)

```
DRAFT ──────────► APPROVED ──────────► SUBMITTED
  │                                        │
  │                                   (record-payments)
  │                                        │
  ▼                                        ▼
CANCELLED ◄─────────────────── COMPLETED / PARTIAL
```

Each batch item follows: `PENDING → PAID`

**WHT Deduction** (Ethiopian Proc. 1395/2025, Art. 94):
- Applied automatically when `bill.whtApplicable = true`
- Rate: `WHT_RATE = 0.02` (2%)
- Formula: `netPayable = outstanding - whtAmount - cashDiscountAmount`

---

## 5. Gateway-Initiated Payment Flow (Telebirr / Chapa)

```
React (Portal / Frontend)
    │
    ▼
POST /payments/telebirr/initiate
    │  { transactionId: invoice.id, amount, ... }
    ▼
TelebirrService → Telebirr API
    │  Returns: checkoutUrl
    ▼
Customer completes payment on Telebirr
    │
    ▼
POST /payments/telebirr/callback  (Telebirr calls back)
    │  Signature verified by TelebirrCryptoService
    ▼
EventEmitter2 emits 'payment.completed'
    │
    ▼
PaymentEventListener.handlePaymentCompleted()
    ├── Invoice.update({ status: 'PAID', paymentGatewayRef })
    ├── ThreeWayReconciliationService.linkLegs()   (fire-and-forget)
    └── NotificationDispatchService.dispatch()     (in_app + email)
```

**Key mapping rule:** `transactionId` passed at initiation == `Invoice.id` used at settlement.

---

## 6. VAT Declaration Payment Flow

```
TenantVatDeclaration created  (status: DRAFT)
    │
    ▼
Taxpayer pays via Telebirr or CBE mobile
    │
    ▼
POST /api/v1/payment-callbacks/telebirr-webhook
  or POST /api/v1/payment-callbacks/cbe-webhook
    │
    ▼
PaymentGatewayService (packages/banking)
    ├── Looks up declaration by outTradeNo (Telebirr) or paymentReference (CBE)
    └── Updates status → CLEARED, stores paymentReference
```

---

## 7. Payment Verification (Multi-Network)

`POST /ovds/payments/verify`

Supported networks and their env vars:

| Network | Env Variables |
|---------|-------------|
| `TELEBIRR` | `TELEBIRR_API_URL`, `TELEBIRR_API_KEY`, `TELEBIRR_MERCHANT_ID` |
| `CBE_BIRR` | `CBE_BIRR_API_URL`, `CBE_BIRR_API_KEY`, `CBE_BIRR_MERCHANT_ID` |
| `AWASH_BANK` | `AWASH_BANK_API_URL`, `AWASH_BANK_API_KEY`, `AWASH_BANK_MERCHANT_ID` |
| `DASHEN_BANK` | `DASHEN_BANK_API_URL`, `DASHEN_BANK_API_KEY`, `DASHEN_BANK_MERCHANT_ID` |
| `AMOLE` | `AMOLE_API_URL`, `AMOLE_API_KEY`, `AMOLE_MERCHANT_ID` |
| `LEUL_FALLBACK` | `LEUL_VERIFY_API_URL` (default: `https://verify.leul.et/api/v1`), `LEUL_VERIFY_API_KEY` |

Returns a stub response when credentials are not configured; throws `400` once configured.

---

## 8. Payment Summary Endpoints

| Endpoint | Returns |
|----------|---------|
| `GET /ovds/payments/summary` | `totalInflow` (invoices paid), `totalOutflow` (bills paid), `totalPending`, `totalOverdue` |
| `GET /ovds/purchases/payments` | Paginated vendor (bill) payments list |
| `GET /ovds/invoices/payments` | Flat list of all invoice payments (portal-facing) |

---

## 9. EEU Spec → OVDS Mapping

The EEU boot.md defines a customer electricity billing service. Its concepts map to OVDS models:

| EEU Concept (from spec) | OVDS Equivalent |
|------------------------|-----------------|
| `Bill.amountEtb` | `Invoice.totalAmount` (AR) or `Bill.total` (AP) |
| `Bill.isPaid` | `Invoice.status === 'PAID'` / `Bill.status === 'PAID'` |
| `Bill.receiptNumber` | `InvoicePayment.reference` or `BillPayment.reference` |
| `Bill.dueDate` | `Invoice.dueDate` / `Bill.dueDate` |
| `BillingService.initiateBillPayment()` → Chapa | `TelebirrController.initiatePayment()` |
| `BillingService.handlePaymentWebhook()` | `PaymentEventListener.handlePaymentCompleted()` |
| `calculateTariffEtb()` (progressive tariff) | Custom logic to add in `SalesService.create()` per tariff category |
| Chapa `checkout_url` → `returnUrl` | `checkoutUrl` returned by `TelebirrService.initiatePayment()` |
| SMS OTP auth (`+251` phone format) | Existing `AuthService` with phone-based JWT |
| Receipt PDF download | Add `ReceiptService` → `GET /sales/invoices/:id/receipt` returning `application/pdf` |
| Admin meter reading approval → bill generation | Maps to admin-review flow → `BillPayment.create()` |
| `TelegramUpdate.onCheckBill()` | `GET /ovds/payments/summary` or `GET /ovds/invoices/:id` |

---

## 10. Canonical Payment Order for Any Bill or Invoice

This is the definitive sequence to follow for all payment processing in OVDS:

```
Step 1 — GENERATE
  Invoice:  POST /sales/invoices  (or /ovds/invoices)
  Bill:     POST /ovds/bills
  → Document created, GL journal auto-posted if chart-of-accounts is configured.

Step 2 — SEND / APPROVE
  Invoice:  POST /sales/invoices/:id/send  → status SENT
  Bill:     status moves to PENDING (approval flow or manual)

Step 3 — AWAIT PAYMENT
  Scheduled cron flags Invoice → OVERDUE if past dueDate.
  Bill remains PENDING until payment recorded.

Step 4 — COLLECT / PAY
  Invoice (manual):   POST /sales/invoices/:id/payments  { amount, method, paidAt, reference }
  Invoice (gateway):  POST /payments/telebirr/initiate → redirect → callback → auto-reconcile
  Bill (individual):  POST /ovds/bills/:id/payments  { amount, method, paidAt, reference }
  Bill (batch run):   GET  /treasury/supplier-payment-run/proposal
                      POST /treasury/supplier-payment-run/batches
                      PATCH .../batches/:id/approve
                      PATCH .../batches/:id/submit
                      POST  .../batches/:id/record-payments

Step 5 — RECONCILE
  invoice.status → PAID | PARTIAL  (computed from InvoicePayment aggregate)
  bill.status    → PAID | PARTIAL  (computed from BillPayment aggregate)
  GL clearing entry posted automatically.

Step 6 — NOTIFY
  PaymentEventListener dispatches in_app + email notification to company owner.
  Portal Payments page (/payments) reflects updated status immediately.

Step 7 — RECEIPT / EXPORT
  Invoice: GET /sales/invoices/:id/receipt  → PDF via ReceiptService (pdfkit)
  Bill:    Export via PaymentGateway page CSV / payment batch export
  VAT:     TenantVatDeclaration.paymentReference stored after CLEARED
```

---

## 11. Data Model Write Rules (Authoritative)

| Table | Write via | Notes |
|-------|-----------|-------|
| `invoicepayment` | `SalesService.recordPayment()` | Always use this — do not write directly |
| `billpayment` | `POST /ovds/bills/:id/payments` | Canonical bill payment path |
| `paymentbatch` / `paymentbatchitem` | `SupplierPaymentRunController` | Batch vendor payments only |
| `vendor_payment` | **Legacy** — do not add new writes | Only `PurchasesController` still writes here |
| `payment` | **Frozen/Deprecated** — do not write | Schema comment: use `BillPayment + JournalLine` |
| `tenantvatdeclaration` | `PaymentGatewayService` (banking pkg) | VAT-only path |

---

## 12. Gap Implementations (from EEU spec — all closed)

| Feature | File(s) | Status |
|---------|---------|--------|
| **Chapa payment service** | `apps/backend/src/payment-gateway/chapa.service.ts` | ✅ Done |
| **Chapa controller** | `apps/backend/src/payment-gateway/chapa.controller.ts` | ✅ Done |
| **Chapa DTOs** | `apps/backend/src/payment-gateway/dto/chapa.dto.ts` | ✅ Done |
| **PDF receipt generation** | `apps/backend/src/sales/receipt.service.ts` | ✅ Done |
| **Receipt endpoint** | `GET /sales/invoices/:id/receipt` in `SalesController` | ✅ Done |
| **Progressive tariff calculator** | `SalesService.calculateProgressiveTariffEtb(kwh)` (static method) | ✅ Done |
| **Bill payment endpoint** | `POST /ovds/bills/:id/payments` + `GET /ovds/bills/:id/payments` | ✅ Done |
| **Live payment verification** | `OvdsController.verifyPayment()` — 6 networks, real HTTP + stub fallback | ✅ Done |
| **gatewayRef / gatewayName on BillPayment** | `packages/database/prisma/schema.prisma` BillPayment model | ✅ Done |
| **gatewayRef / gatewayName on InvoicePayment** | `packages/database/prisma/schema.prisma` InvoicePayment model | ✅ Done |

### Post-implementation steps required

```bash
# 1. Install pdfkit (added to backend package.json)
pnpm install --filter @ovds/backend

# 2. Push schema changes (adds gatewayRef, gatewayName columns to billpayment + invoicepayment)
pnpm exec prisma db push --schema=packages/database/prisma/schema.prisma

# 3. Configure env vars for live payment gateway verification
CHAPA_SECRET_KEY=CHASECK_...
CHAPA_WEBHOOK_SECRET=...
TELEBIRR_SECRET_KEY=...
CBE_BIRR_API_URL=...     CBE_BIRR_API_KEY=...     CBE_BIRR_MERCHANT_ID=...
AWASH_BANK_API_URL=...   AWASH_BANK_API_KEY=...   AWASH_BANK_MERCHANT_ID=...
DASHEN_BANK_API_URL=...  DASHEN_BANK_API_KEY=...  DASHEN_BANK_MERCHANT_ID=...
AMOLE_API_URL=...        AMOLE_API_KEY=...         AMOLE_MERCHANT_ID=...
LEUL_VERIFY_API_URL=https://verify.leul.et/api/v1
LEUL_VERIFY_API_KEY=...
```
