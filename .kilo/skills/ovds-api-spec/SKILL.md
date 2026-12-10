---
name: ovds-api-spec
description: Complete API specifications for OVDS ecosystem - REST endpoints, JSON payloads, UBL 2.1 XML, ISO 20022 messages for all 13+ actors (MoR, ERCA, Banks, Trade, Justice, Land, Insurance, AABE, External Auditors, E-Commerce, Telecom, National ID, Transport). Use when designing or implementing API contracts, OpenAPI/Swagger documentation, request/response validation, or client SDK generation.
---

# OVDS API Specifications

You are designing the **complete API contract surface** for the OVDS ecosystem — covering all 13+ institutional actors with standardized REST endpoints, JSON payloads, UBL 2.1 XML for e-invoicing, and ISO 20022 for payments.

---

## API Design Standards

### Base Configuration
- **Protocol**: HTTPS + mTLS (mutual TLS)
- **Base Path**: `/api/v1/` (versioned in URL)
- **Authentication**: OAuth 2.1 + JWT (RS256) with audience restriction
- **Rate Limiting**: Token bucket per TIN/Fayda ID (configurable tiers)
- **Idempotency**: `Idempotency-Key` header required for POST/PUT/PATCH/DELETE
- **Request Tracing**: `X-Request-ID` header (UUID) for all requests
- **Response Envelope**: Standardized wrapper for all responses

### Standard Response Envelope

```typescript
// All successful responses
interface ApiResponse<T> {
  success: true;
  data: T;
  metadata: ResponseMetadata;
}

// All error responses
interface ApiErrorResponse {
  success: false;
  error: ApiError;
  metadata: ResponseMetadata;
}

interface ResponseMetadata {
  requestId: string;        // UUID for tracing
  timestamp: string;        // ISO 8601 UTC
  version: string;          // API version (e.g., "v1")
  actorTin: string;         // Requesting actor's TIN
  processingTimeMs: number; // Server processing time
}

interface ApiError {
  code: string;             // Machine-readable error code
  message: string;          // Human-readable message
  details?: Record<string, unknown>; // Field-level errors, etc.
  documentationUrl?: string; // Link to error docs
}
```

### Standard Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `VALIDATION_ERROR` | 400 | Request payload validation failed |
| `UNAUTHORIZED` | 401 | Missing or invalid authentication |
| `FORBIDDEN` | 403 | Insufficient permissions/role |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Resource conflict (duplicate IRN, etc.) |
| `RATE_LIMITED` | 429 | Rate limit exceeded |
| `INTERNAL_ERROR` | 500 | Unexpected server error |
| `SERVICE_UNAVAILABLE` | 503 | Dependency unavailable |
| `IRN_DUPLICATE` | 409 | Invoice Reference Number already exists |
| `SIGNATURE_INVALID` | 400 | Digital signature verification failed |
| `TIN_NOT_FOUND` | 404 | TIN not registered |
| `FAYDA_NOT_VERIFIED` | 400 | Fayda ID verification failed |
| `MODULE_NOT_ENABLED` | 403 | Required module not enabled for company |
| `PERIOD_LOCKED` | 403 | Fiscal period is locked |
| `INSUFFICIENT_FUND` | 400 | Insufficient balance (Disaster Fund, etc.) |

---

## Core Endpoints by Actor

### 1. Universal Entity & Identity (All Actors)

```yaml
# OpenAPI 3.0 Specification
paths:
  /api/v1/entities/verify:
    post:
      summary: Verify TIN/Fayda ID validity
      operationId: verifyEntity
      tags: [Identity]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [tin]
              properties:
                tin:
                  type: string
                  pattern: '^ET-\d{8}-\d$'
                  example: "ET-12345678-9"
                faydaId:
                  type: string
                  pattern: '^\d{12}$'
                  example: "123456789012"
      responses:
        '200':
          description: Entity verified
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/EntityVerificationResponse'
        '404':
          $ref: '#/components/responses/NotFound'
        '401':
          $ref: '#/components/responses/Unauthorized'

  /api/v1/entities/{tin}:
    get:
      summary: Get entity details by TIN
      operationId: getEntity
      tags: [Identity]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      parameters:
        - name: tin
          in: path
          required: true
          schema:
            type: string
            pattern: '^ET-\d{8}-\d$'
      responses:
        '200':
          description: Entity details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/EntityDetailResponse'
        '404':
          $ref: '#/components/responses/NotFound'

  /api/v1/entities:
    post:
      summary: Register new entity
      operationId: registerEntity
      tags: [Identity]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/EntityRegistrationRequest'
      responses:
        '201':
          description: Entity registered
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/EntityRegistrationResponse'
        '409':
          $ref: '#/components/responses/Conflict'
```

### 2. Fiscal & Tax Endpoints (MoR, ERCA, Taxpayers)

```yaml
  /api/v1/fiscal/invoices:
    post:
      summary: Create and submit VAT invoice (generates IRN)
      operationId: createInvoice
      tags: [Fiscal]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreateInvoiceRequest'
      responses:
        '201':
          description: Invoice created with IRN
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/InvoiceResponse'
        '409':
          $ref: '#/components/responses/Conflict'

    get:
      summary: List invoices with filters
      operationId: listInvoices
      tags: [Fiscal]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      parameters:
        - name: sellerTin
          in: query
          schema:
            type: string
        - name: buyerTin
          in: query
          schema:
            type: string
        - name: status
          in: query
          schema:
            type: string
            enum: [DRAFT, SUBMITTED, VALIDATED, APPROVED, REJECTED, CANCELLED]
        - name: dateFrom
          in: query
          schema:
            type: string
            format: date
        - name: dateTo
          in: query
          schema:
            type: string
            format: date
        - name: page
          in: query
          schema:
            type: integer
            default: 1
        - name: limit
          in: query
          schema:
            type: integer
            default: 20
            maximum: 100
      responses:
        '200':
          description: Paginated invoice list
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/PaginatedInvoicesResponse'

  /api/v1/fiscal/invoices/{irn}:
    get:
      summary: Get invoice by IRN
      operationId: getInvoiceByIrn
      tags: [Fiscal]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      parameters:
        - name: irn
          in: path
          required: true
          schema:
            type: string
            pattern: '^IRN-\d{8}-[A-F0-9]{8}$'
      responses:
        '200':
          description: Invoice details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/InvoiceDetailResponse'

  /api/v1/fiscal/invoices/{irn}/validate:
    post:
      summary: Validate IRN and QR code
      operationId: validateInvoiceIrn
      tags: [Fiscal]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      responses:
        '200':
          description: Validation result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/IrnValidationResponse'

  /api/v1/fiscal/vat/filings:
    post:
      summary: Submit VAT return filing
      operationId: fileVatReturn
      tags: [Fiscal]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/VatFilingRequest'
      responses:
        '201':
          description: VAT filing submitted
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/VatFilingResponse'

  /api/v1/fiscal/wht/filings:
    post:
      summary: Submit WHT return filing
      operationId: fileWhtReturn
      tags: [Fiscal]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WhtFilingRequest'

  /api/v1/fiscal/tot/filings:
    post:
      summary: Submit TOT return filing
      operationId: fileTotReturn
      tags: [Fiscal]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/TotFilingRequest'
```

### 3. Disaster Fund Endpoints

```yaml
  /api/v1/disaster-fund/donations/initiate:
    post:
      summary: Initiate donation (multi-channel)
      operationId: initiateDonation
      tags: [DisasterFund]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/DonationInitiationRequest'
      responses:
        '201':
          description: Donation initiated with payment instructions
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/DonationInitiationResponse'

  /api/v1/disaster-fund/donations/{donationId}/status:
    get:
      summary: Check donation status
      operationId: getDonationStatus
      tags: [DisasterFund]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      parameters:
        - name: donationId
          in: path
          required: true
          schema:
            type: string
            pattern: '^DON-\d{8}-\d{3}$'
      responses:
        '200':
          description: Donation status
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/DonationStatusResponse'

  /api/v1/disaster-fund/verify/receipt/{receiptIrn}:
    get:
      summary: Public receipt verification
      operationId: verifyDonationReceipt
      tags: [DisasterFund]
      # Public endpoint - no auth required
      parameters:
        - name: receiptIrn
          in: path
          required: true
          schema:
            type: string
            pattern: '^REC-IRN-\d{8}-[A-F0-9]{8}$'
      responses:
        '200':
          description: Verification result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ReceiptVerificationResponse'
        '404':
          $ref: '#/components/responses/NotFound'

  /api/v1/disaster-fund/dashboard:
    get:
      summary: Public transparency dashboard
      operationId: getDisasterFundDashboard
      tags: [DisasterFund]
      # Public endpoint - no auth required
      responses:
        '200':
          description: Dashboard data
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/DisasterFundDashboardResponse'

  /api/v1/disaster-fund/disbursements:
    post:
      summary: Request disbursement (MoR/authorized)
      operationId: requestDisbursement
      tags: [DisasterFund]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/DisbursementRequest'
      responses:
        '201':
          description: Disbursement requested
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/DisbursementResponse'

  /api/v1/disaster-fund/reports/quarterly:
    get:
      summary: Quarterly transparency report
      operationId: getQuarterlyReport
      tags: [DisasterFund]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      parameters:
        - name: year
          in: query
          required: true
          schema:
            type: integer
            minimum: 2020
        - name: quarter
          in: query
          required: true
          schema:
            type: integer
            minimum: 1
            maximum: 4
      responses:
        '200':
          description: Quarterly report
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/TransparencyReportResponse'
```

### 4. Ledger & Accounting Endpoints

```yaml
  /api/v1/ledger/journals:
    post:
      summary: Create journal entry (double-entry)
      operationId: createJournalEntry
      tags: [Ledger]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/JournalEntryRequest'
      responses:
        '201':
          description: Journal entry created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/JournalEntryResponse'

    get:
      summary: List journal entries
      operationId: listJournalEntries
      tags: [Ledger]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      parameters:
        - name: period
          in: query
          schema:
            type: string
            pattern: '^\d{4}-\d{2}$'
        - name: accountCode
          in: query
          schema:
            type: string
        - name: fundType
          in: query
          schema:
            type: string
            enum: [GENERAL, RESTRICTED_DISASTER, RESTRICTED_GRANT, RESTRICTED_TRUST]
      responses:
        '200':
          description: Paginated journal entries

  /api/v1/ledger/trial-balance:
    get:
      summary: Generate trial balance
      operationId: getTrialBalance
      tags: [Ledger]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      parameters:
        - name: period
          in: query
          required: true
          schema:
            type: string
            pattern: '^\d{4}-\d{2}$'
        - name: fundType
          in: query
          schema:
            type: string
      responses:
        '200':
          description: Trial balance
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/TrialBalanceResponse'

  /api/v1/ledger/financial-statements:
    post:
      summary: Generate financial statements (IFRS/IPSAS)
      operationId: generateFinancialStatements
      tags: [Ledger]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/FinancialStatementsRequest'
      responses:
        '200':
          description: Financial statements
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/FinancialStatementsResponse'
```

### 5. Compliance & Validation Endpoints

```yaml
  /api/v1/compliance/ifrs/validate:
    post:
      summary: Validate IFRS financial statements
      operationId: validateIfrs
      tags: [Compliance]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/IfrsValidationRequest'
      responses:
        '200':
          description: Validation result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/IfrsValidationResponse'

  /api/v1/compliance/ipsas/validate:
    post:
      summary: Validate IPSAS financial statements
      operationId: validateIpsas
      tags: [Compliance]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/IpsasValidationRequest'

  /api/v1/compliance/aabe/validate:
    post:
      summary: AABE compliance check for listed entities
      operationId: validateAabe
      tags: [Compliance]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/AabeValidationRequest'

  /api/v1/compliance/audit/trail:
    get:
      summary: Get audit trail for entity
      operationId: getAuditTrail
      tags: [Compliance]
      security:
        - BearerAuth: []
        - MTLSAuth: []
      parameters:
        - name: entityTin
          in: query
          required: true
          schema:
            type: string
        - name: dateFrom
          in: query
          schema:
            type: string
            format: date
        - name: dateTo
          in: query
          schema:
            type: string
            format: date
        - name: actionTypes
          in: query
          schema:
            type: array
            items:
              type: string
      responses:
        '200':
          description: Audit trail entries
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/AuditTrailResponse'
```

### 6. External Actor Webhooks

```yaml
  /api/v1/webhooks/telebirr:
    post:
      summary: Telebirr payment notification
      operationId: telebirrWebhook
      tags: [Webhooks]
      # Authenticated via HMAC signature header
      security:
        - HmacAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/TelebirrWebhookPayload'
      responses:
        '200':
          description: Webhook processed

  /api/v1/webhooks/bank:
    post:
      summary: Bank payment notification (ISO 20022 camt.054)
      operationId: bankWebhook
      tags: [Webhooks]
      security:
        - MTLSAuth: []
        - HmacAuth: []
      requestBody:
        required: true
        content:
          application/xml:
            schema:
              $ref: '#/components/schemas/Iso20022Camt054'

  /api/v1/webhooks/fayda:
    post:
      summary: Fayda identity verification callback
      operationId: faydaWebhook
      tags: [Webhooks]
      security:
        - HmacAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/FaydaWebhookPayload'

  /api/v1/webhooks/transport:
    post:
      summary: Transport checkpoint notification
      operationId: transportWebhook
      tags: [Webhooks]
      security:
        - MTLSAuth: []
        - HmacAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/TransportCheckpointPayload'
```

---

## Request/Response Schemas

### Create Invoice Request

```typescript
// packages/contracts/src/api/fiscal.ts
export const CreateInvoiceRequestSchema = z.object({
  transactionType: z.enum(['SALES_INVOICE', 'PURCHASE_INVOICE', 'CREDIT_NOTE', 'DEBIT_NOTE']),
  sellerTin: z.string().regex(/^ET-\d{8}-\d$/),
  buyerTin: z.string().regex(/^ET-\d{8}-\d$/).optional(),
  subtotal: z.number().positive().multipleOf(0.01),
  vatAmount: z.number().min(0).multipleOf(0.01).default(0),
  whtAmount: z.number().min(0).multipleOf(0.01).default(0),
  customsDuty: z.number().min(0).multipleOf(0.01).default(0),
  totalAmount: z.number().positive().multipleOf(0.01),
  currency: z.string().length(3).default('ETB'),
  paymentChannel: z.enum(['BANK', 'TELEBIRR', 'MPESA', 'CASH', 'CARD', 'ONLINE_BANKING']),
  taxPeriod: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  items: z.array(z.object({
    itemCode: z.string().min(1).max(100),
    itemName: z.string().min(1).max(300),
    description: z.string().max(1000).optional(),
    hsCode: z.string().max(20).optional(),
    quantity: z.number().positive().multipleOf(0.0001),
    unitOfMeasure: z.string().max(20),
    unitPrice: z.number().positive().multipleOf(0.01),
    discountPercent: z.number().min(0).max(100).default(0),
    vatRate: z.number().min(0).max(100).default(15),
    whtRate: z.number().min(0).max(100).default(0),
    exciseRate: z.number().min(0).max(100).default(0)
  })).min(1)
}).strict();

export type CreateInvoiceRequest = z.infer<typeof CreateInvoiceRequestSchema>;
```

### Invoice Response

```typescript
export const InvoiceResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    irn: z.string().regex(/^IRN-\d{8}-[A-F0-9]{8}$/),
    transactionId: z.string().uuid(),
    status: z.enum(['DRAFT', 'SUBMITTED', 'VALIDATED', 'APPROVED', 'REJECTED', 'CANCELLED']),
    qrCodeBase64: z.string(), // Base64 PNG
    digitalSignature: z.string(),
    certificateThumbprint: z.string().length(64),
    issuedAt: z.string().datetime(),
    validationUrl: z.string().url()
  }),
  metadata: ResponseMetadataSchema
}).strict();

export type InvoiceResponse = z.infer<typeof InvoiceResponseSchema>;
```

### VAT Filing Request

```typescript
export const VatFilingRequestSchema = z.object({
  period: z.string().regex(/^\d{4}-\d{2}$/), // e.g., "2026-11"
  filings: z.array(z.object({
    irn: z.string().regex(/^IRN-\d{8}-[A-F0-9]{8}$/),
    invoiceDate: z.string().date(),
    buyerTin: z.string().regex(/^ET-\d{8}-\d$/).optional(),
    buyerName: z.string().max(300).optional(),
    supplyType: z.enum(['STANDARD', 'ZERO_RATED', 'EXEMPT', 'OUT_OF_SCOPE']),
    taxableAmount: z.number().multipleOf(0.01),
    vatAmount: z.number().multipleOf(0.01),
    vatRate: z.number().min(0).max(100)
  })).min(1),
  totalTaxableAmount: z.number().multipleOf(0.01),
  totalVatAmount: z.number().multipleOf(0.01),
  paymentReference: z.string().max(100).optional(),
  declarationType: z.enum(['ORIGINAL', 'AMENDED', 'SUPPLEMENTARY']).default('ORIGINAL')
}).strict();

export type VatFilingRequest = z.infer<typeof VatFilingRequestSchema>;
```

### Donation Initiation Request

```typescript
export const DonationInitiationRequestSchema = z.object({
  donorTin: z.string().regex(/^ET-\d{8}-\d$/),
  donorFaydaId: z.string().regex(/^\d{12}$/).optional(),
  amount: z.number().positive().multipleOf(0.01),
  currency: z.string().length(3).default('ETB'),
  paymentChannel: z.enum(['BANK', 'TELEBIRR', 'MPESA', 'CASH', 'CARD', 'ONLINE_BANKING']),
  donorEmail: z.string().email().optional(),
  donorPhone: z.string().max(50).optional(),
  anonymous: z.boolean().default(false)
}).strict();

export type DonationInitiationRequest = z.infer<typeof DonationInitiationRequestSchema>;
```

### Donation Initiation Response

```typescript
export const DonationInitiationResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    donationId: z.string().regex(/^DON-\d{8}-\d{3}$/),
    paymentReference: z.string(),
    paymentInstructions: z.union([
      z.object({ // Telebirr
        type: z.literal('TELEBIRR'),
        ussdCode: z.string(),
        message: z.string(),
        expiresAt: z.string().datetime()
      }),
      z.object({ // Bank
        type: z.literal('BANK'),
        bankName: z.string(),
        accountName: z.string(),
        accountNumber: z.string(),
        iban: z.string().optional(),
        swift: z.string().optional(),
        reference: z.string(),
        amount: z.number(),
        xmlPayload: z.string().optional() // ISO 20022 pain.001
      }),
      z.object({ // M-Pesa
        type: z.literal('MPESA'),
        paybillNumber: z.string(),
        accountNumber: z.string(),
        amount: z.number(),
        expiresAt: z.string().datetime()
      })
    ]),
    expiresAt: z.string().datetime()
  }),
  metadata: ResponseMetadataSchema
}).strict();

export type DonationInitiationResponse = z.infer<typeof DonationInitiationResponseSchema>;
```

---

## OpenAPI Document Generation

```typescript
// packages/api-spec/src/generate-openapi.ts
import { OpenAPIObject } from 'openapi3-ts/oas30';
import { z } from 'zod';
import { zodToOpenAPI } from 'zod-openapi';

export function generateOpenApiSpec(): OpenAPIObject {
  const spec: OpenAPIObject = {
    openapi: '3.0.3',
    info: {
      title: 'OVDS Ecosystem API',
      version: '1.0.0',
      description: 'API specification for the Online Vat Declaration System (OVDS) ecosystem',
      contact: {
        name: 'OVDS API Team',
        email: 'api@ovds.et',
        url: 'https://ovds.et'
      },
      license: {
        name: 'Proprietary',
        url: 'https://ovds.et/license'
      }
    },
    servers: [
      {
        url: 'https://api.ovds.et/api/v1',
        description: 'Production server'
      },
      {
        url: 'https://api-staging.ovds.et/api/v1',
        description: 'Staging server'
      },
      {
        url: 'http://localhost:3000/api/v1',
        description: 'Development server'
      }
    ],
    security: [
      { BearerAuth: [] },
      { MTLSAuth: [] }
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'OAuth 2.1 JWT token (RS256)'
        },
        MTLSAuth: {
          type: 'mutualTLS',
          description: 'Mutual TLS client certificate authentication'
        },
        HmacAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-Signature',
          description: 'HMAC-SHA256 signature for webhook verification'
        }
      },
      schemas: {
        // Generated from Zod schemas
        ...generateSchemasFromZod()
      },
      responses: {
        Unauthorized: {
          description: 'Unauthorized',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiErrorResponse' }
            }
          }
        },
        Forbidden: {
          description: 'Forbidden',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiErrorResponse' }
            }
          }
        },
        NotFound: {
          description: 'Not Found',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiErrorResponse' }
            }
          }
        },
        Conflict: {
          description: 'Conflict',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiErrorResponse' }
            }
          }
        }
      }
    },
    paths: generatePaths(),
    tags: [
      { name: 'Identity', description: 'Entity verification and registration' },
      { name: 'Fiscal', description: 'VAT, WHT, TOT, E-Invoicing, Customs' },
      { name: 'DisasterFund', description: 'Disaster relief fund management' },
      { name: 'Ledger', description: 'Double-entry accounting and financial statements' },
      { name: 'Compliance', description: 'IFRS/IPSAS/AABE validation and audit' },
      { name: 'Webhooks', description: 'External actor callbacks' }
    ]
  };

  return spec;
}
```

---

## Client SDK Generation

```bash
# Generate TypeScript SDK from OpenAPI spec
npx @hey-api/openapi-ts \
  -i ./openapi.json \
  -o ./packages/sdk/src/generated \
  --client axios \
  --schemas true \
  --enums true \
  --services true \
  --types true

# Generate Python SDK
npx @hey-api/openapi-ts \
  -i ./openapi.json \
  -o ./sdks/python \
  --client httpx \
  --language python
```

---

## API Versioning Strategy

| Version | Status | Deprecation Date | Migration Guide |
|---------|--------|------------------|-----------------|
| `v1` | Current | TBD | N/A |
| `v2` | Planned | N/A | In development |

### Versioning Rules
- **Breaking changes** → New version (`v2`, `v3`, etc.)
- **Non-breaking additions** → Same version, update minor
- **Deprecation notice** → 12 months minimum
- **Migration period** → 6 months overlap

---

## Related Skills

- `ovds-core-identifiers` — TIN/Fayda ID, IRN in API contracts
- `ovds-reporting-standards` — UBL 2.1, ISO 20022 payload schemas
- `ovds-nestjs-backend` — Controller implementation matching spec
- `ovds-database-schema` — Zod schemas from Prisma models
- `ovds-rbac` — Permission/role metadata in API
- `ovds-external-integrations` — Actor-specific endpoint contracts
- `ovds-test-suite` — API contract testing