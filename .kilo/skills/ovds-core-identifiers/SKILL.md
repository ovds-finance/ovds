---
name: ovds-core-identifiers
description: Core common identifiers for OVDS ecosystem - Universal TIN/Fayda ID, Digital Signature (IRN/QR Code), Immutable Timestamp & Audit Trail, Standardized API/Interoperability. Use when implementing entity identification, digital receipts/invoices with IRN, tamper-proof audit logs, or cross-system data exchange via JSON/XML APIs. Critical for all 13+ ecosystem actors.
---

# OVDS Core Common Identifiers

You are implementing the **four foundational identifiers** that every actor in the OVDS ecosystem (13+ actors) must use for seamless interoperability, legal compliance, and audit integrity.

## 1. Universal Entity Identifier (TIN + Fayda/National ID)

Every entity (taxpayer, bank, government agency, auditor, NGO, business, individual) must have:

- **TIN (Tax Identification Number)**: Mandatory for all tax-related transactions, VAT invoicing, customs declarations, tax clearance
- **Fayda ID (National ID)**: Biometric-backed unique identifier for citizens/residents, used for KYC, license issuance, land registration, banking
- **Entity Type Classification**: `Taxpayer`, `Bank`, `Gov_Agency`, `Auditor`, `NGO`, `Business`, `Individual`
- **Accounting Standard**: `IFRS`, `IFRS_SME`, `IPSAS` — determines financial reporting framework

### Implementation Rules

```typescript
// Universal Entity Interface (shared across all modules)
interface UniversalEntity {
  entityId: string;           // UUID v4
  tinNumber: string;          // Unique, format: ET-XXXXXXXX-X
  faydaId?: string;           // Unique, 12-digit biometric ID
  entityType: EntityType;     // Enum: Taxpayer | Bank | Gov_Agency | Auditor | NGO | Business | Individual
  accountingStandard: AccountingStandard; // Enum: IFRS | IFRS_SME | IPSAS
  legalRegistrations: LegalRegistration[];
  createdAt: Date;
  updatedAt: Date;
  isActive: boolean;
}

enum EntityType {
  TAXPAYER = 'Taxpayer',
  BANK = 'Bank',
  GOV_AGENCY = 'Gov_Agency',
  AUDITOR = 'Auditor',
  NGO = 'NGO',
  BUSINESS = 'Business',
  INDIVIDUAL = 'Individual'
}

enum AccountingStandard {
  IFRS = 'IFRS',
  IFRS_SME = 'IFRS_SME',
  IPSAS = 'IPSAS'
}
```

### Database Schema (Prisma)

```prisma
model UniversalEntity {
  entityId          String   @id @default(uuid()) @db.Uuid
  tinNumber         String   @unique @db.VarChar(20)
  faydaId           String?  @unique @db.VarChar(12)
  entityType        EntityType
  accountingStandard AccountingStandard
  legalRegistrations LegalRegistration[]
  fiscalTransactions FiscalTransaction[] @relation("SellerTransactions")
  fiscalTransactionsBuyer FiscalTransaction[] @relation("BuyerTransactions")
  accountingLedger  AccountingLedger[]
  auditLogs         AuditLog[]
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
  isActive          Boolean  @default(true)

  @@index([tinNumber])
  @@index([faydaId])
  @@index([entityType])
}

enum EntityType {
  TAXPAYER
  BANK
  GOV_AGENCY
  AUDITOR
  NGO
  BUSINESS
  INDIVIDUAL
}

enum AccountingStandard {
  IFRS
  IFRS_SME
  IPSAS
}
```

---

## 2. Digital Signature & Legal Receipt (IRN + QR Code)

Every financial transaction must carry a **cryptographically verifiable digital receipt**:

### Invoice Reference Number (IRN)

- **Format**: `IRN-{YYYYMMDD}-{UUIDv4-short}` (e.g., `IRN-20261130-A1B2C3D4`)
- **Generation**: SHA-256 hash of canonical invoice JSON + issuer private key signature
- **Immutability**: Once generated, cannot be modified — any change creates new IRN
- **Verification**: Public key verification via MoR/ERCA certificate external-auditor

### QR Code Payload (UBL 2.1 Compliant)

```json
{
  "irn": "IRN-20261130-A1B2C3D4",
  "tin": "ET-12345678-9",
  "faydaId": "123456789012",
  "timestamp": "2026-11-30T10:30:00Z",
  "amount": 15000.00,
  "currency": "ETB",
  "vatAmount": 2250.00,
  "signature": "BASE64_RSA_SIGNATURE",
  "certificateThumbprint": "SHA256_THUMBPRINT"
}
```

### Implementation

```typescript
// Digital Signature Service
interface DigitalSignatureService {
  generateIRN(invoice: FiscalInvoice): string;
  signInvoice(invoice: FiscalInvoice, privateKey: string): SignedInvoice;
  verifySignature(signedInvoice: SignedInvoice, publicKey: string): boolean;
  generateQRCode(signedInvoice: SignedInvoice): string; // Base64 PNG
}

interface SignedInvoice {
  invoice: FiscalInvoice;
  irn: string;
  digitalSignature: string;      // RSA-2048/PSS-SHA256
  certificateThumbprint: string; // SHA-256 of X.509 cert
  qrCodeBase64: string;
  signedAt: Date;
}

// IRN Generation Algorithm
function generateIRN(invoice: FiscalInvoice): string {
  const canonical = JSON.stringify({
    tin: invoice.sellerTin,
    buyerTin: invoice.buyerTin,
    items: invoice.items.map(i => ({
      code: i.code,
      qty: i.quantity,
      price: i.unitPrice,
      vat: i.vatRate
    })),
    timestamp: invoice.issuedAt.toISOString()
  });
  const hash = crypto.createHash('sha256').update(canonical).digest('hex').substring(0, 8).toUpperCase();
  return `IRN-${invoice.issuedAt.toISOString().slice(0,10).replace(/-/g,'')}-${hash}`;
}
```

---

## 3. Immutable Timestamp & Audit Trail

**Tamper-proof chronological record** of every create/read/update/delete operation:

### Requirements

- **Append-only log**: No UPDATE or DELETE on audit records
- **Blockchain-style chaining**: Each log entry contains `previousHash` linking to prior entry
- **Digital signature**: Every entry signed by actor's private key
- **Timestamp external-auditor**: Synchronized via NTP + trusted timestamp external-auditor (RFC 3161)

### Audit Log Schema

```prisma
model AuditLog {
  logId            String   @id @default(uuid()) @db.Uuid
  actorId          String   @db.VarChar(36)  // UUID of UniversalEntity
  actionType       ActionType
  entityType       String   @db.VarChar(100) // e.g., "FiscalTransaction"
  entityId         String   @db.VarChar(36)
  oldValue         Json?    // Previous state (null for CREATE)
  newValue         Json?    // New state (null for DELETE)
  timestamp        DateTime @default(now()) @db.Timestamp(6)
  digitalSignature String   @db.Text        // RSA signature of payload
  previousHash     String   @db.VarChar(64) // SHA-256 of previous log entry
  ipAddress        String?  @db.VarChar(45)
  userAgent        String?  @db.Text

  @@index([actorId])
  @@index([entityType, entityId])
  @@index([timestamp])
  @@index([previousHash])
}

enum ActionType {
  CREATE
  READ
  UPDATE
  DELETE
  APPROVE
  REJECT
  SUBMIT
  CANCEL
  SIGN
  VERIFY
}
```

### Chain Integrity Verification

```typescript
async function verifyAuditChain(prisma: PrismaClient): Promise<VerificationResult> {
  const logs = await prisma.auditLog.findMany({
    orderBy: { timestamp: 'asc' },
    select: { logId: true, previousHash: true, digitalSignature: true, actorId: true }
  });

  let previousHash = '0'.repeat(64); // Genesis hash
  const errors: string[] = [];

  for (const log of logs) {
    // Verify chain linkage
    if (log.previousHash !== previousHash) {
      errors.push(`Chain broken at ${log.logId}: expected ${previousHash}, got ${log.previousHash}`);
    }

    // Verify signature (fetch actor's public key)
    const actor = await prisma.universalEntity.findUnique({ where: { entityId: log.actorId } });
    if (actor && !verifySignature(log, actor.publicKey)) {
      errors.push(`Invalid signature at ${log.logId}`);
    }

    // Compute hash for next iteration
    previousHash = computeLogHash(log);
  }

  return { isValid: errors.length === 0, errors };
}
```

---

## 4. Standardized API / Interoperability

**All 13+ actors communicate via unified contracts**:

### API Design Principles

| Principle | Implementation |
|-----------|----------------|
| **Protocol** | HTTPS + mTLS (mutual TLS) |
| **Auth** | OAuth 2.1 + JWT (RS256) with audience restriction |
| **Format** | JSON (primary), XML/UBL 2.1 (government mandates) |
| **Versioning** | URL path versioning (`/api/v1/`, `/api/v2/`) |
| **Rate Limiting** | Token bucket per TIN/Fayda ID (configurable per actor tier) |
| **Idempotency** | `Idempotency-Key` header required for all mutating endpoints |

### Standard Response Envelope

```typescript
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;        // e.g., "TIN_NOT_FOUND", "IRN_DUPLICATE", "SIGNATURE_INVALID"
    message: string;
    details?: Record<string, unknown>;
  };
  metadata: {
    requestId: string;   // UUID for tracing
    timestamp: string;   // ISO 8601
    version: string;     // API version
    actorTin: string;    // Requesting actor's TIN
  };
}
```

### Core Endpoints (All Actors)

| Endpoint | Method | Description | Required Role |
|----------|--------|-------------|---------------|
| `/api/v1/entities/verify` | POST | Verify TIN/Fayda ID validity | All |
| `/api/v1/invoices/validate-irn` | POST | Validate IRN + QR code | All |
| `/api/v1/audit/verify-chain` | POST | Verify audit trail integrity | Auditor, MoR, AABE |
| `/api/v1/certificates/public-key` | GET | Fetch actor's public certificate | All |
| `/api/v1/webhooks/register` | POST | Register webhook for event notifications | Bank, Gov, E-Commerce |

### Event Bus Contracts (Kafka/RabbitMQ)

```typescript
// Core Events - Published to Event Bus
type CoreEvent =
  | { type: 'Invoice.Created'; payload: { irn: string; sellerTin: string; buyerTin: string; amount: number } }
  | { type: 'License.Issued'; payload: { licenseId: string; entityTin: string; licenseType: string } }
  | { type: 'Disaster.Donated'; payload: { donationId: string; donorTin: string; amount: number; fundType: 'RESTRICTED' } }
  | { type: 'Loan.Approved'; payload: { loanId: string; borrowerTin: string; collateralType: string } }
  | { type: 'Tax.Clearance.Issued'; payload: { clearanceId: string; entityTin: string; validUntil: string } }
  | { type: 'Audit.Completed'; payload: { auditId: string; entityTin: string; opinion: 'UNQUALIFIED' | 'QUALIFIED' | 'ADVERSE' } };

// Event Publishing
interface EventBus {
  publish(event: CoreEvent): Promise<void>;
  subscribe(eventType: string, handler: (event: CoreEvent) => Promise<void>): void;
}
```

---

## Integration Checklist

When implementing any OVDS module, verify:

- [ ] Every entity has `tinNumber` + optional `faydaId` with unique constraints
- [ ] All financial transactions generate IRN with RSA-2048/PSS-SHA256 signature
- [ ] QR codes embed full verification payload (UBL 2.1 compliant)
- [ ] Audit logs are append-only with `previousHash` chaining
- [ ] API responses follow standard envelope with request tracing
- [ ] mTLS enforced on all inter-service communication
- [ ] Event bus publishes core events for cross-module triggers
- [ ] Rate limiting keyed by TIN/Fayda ID
- [ ] Idempotency keys required for POST/PUT/PATCH/DELETE

---

## Related Skills

- `ovds-database-schema` — Prisma schema for UniversalEntity, AuditLog
- `ovds-api-spec` — Complete API specifications for all 13 actors
- `ovds-nestjs-backend` — NestJS implementation of core services
- `ovds-nginx-mtls` — mTLS gateway configuration
- `ovds-rbac` — Role-based access control for identifier operations