---
name: ovds-test-suite
description: Automated Integration & E2E Test Suite for OVDS ecosystem - Jest/Supertest for backend, Vitest for frontend, Playwright for E2E, contract testing with Pact, database testing with Prisma, event bus testing with Kafka, RBAC testing, compliance validation testing. Use when writing unit tests, integration tests, end-to-end tests, or contract tests for any OVDS component.
---

# OVDS Test Suite

You are implementing the **comprehensive testing strategy** for the OVDS ecosystem — covering unit tests, integration tests, end-to-end tests, contract tests, and compliance validation tests across all 10 applications and 19 packages.

---

## Testing Architecture

### Test Pyramid

```
                    ┌─────────────┐
                    │   E2E       │  ← Playwright (5-10% of tests)
                    │  (Playwright)│     Critical user journeys
                    └─────────────┘
               ┌───────────────────┐
               │  Integration      │  ← Supertest/Vitest (20-30%)
               │  (API + DB + Bus) │     Service interactions
               └───────────────────┘
         ┌─────────────────────────────┐
         │  Component / Service        │  ← Jest/Vitest (40-50%)
         │  (Unit + Contract)          │     Business logic, validators
         └─────────────────────────────┘
    ┌─────────────────────────────────────┐
    │  Static Analysis / Lint / Typecheck │  ← CI Gates (100%)
    │  (ESLint, TypeScript, Knip)         │     Code quality
    └─────────────────────────────────────┘
```

### Test Organization

```
apps/backend/
├── test/
│   ├── unit/                    # Pure unit tests (no external deps)
│   │   ├── services/
│   │   ├── utils/
│   │   └── validators/
│   ├── integration/             # Integration tests (with test DB)
│   │   ├── modules/
│   │   │   ├── fiscal/
│   │   │   ├── ledger/
│   │   │   ├── disaster-fund/
│   │   │   └── compliance/
│   │   ├── guards/
│   │   ├── interceptors/
│   │   └── event-bus/
│   ├── e2e/                     # Full E2E tests (Supertest)
│   │   ├── api/
│   │   ├── auth/
│   │   └── workflows/
│   ├── contracts/               # Pact contract tests
│   │   ├── fiscal/
│   │   └── disaster-fund/
│   └── fixtures/                # Test data factories
│       ├── entity.fixture.ts
│       ├── invoice.fixture.ts
│       ├── donation.fixture.ts
│       └── ledger.fixture.ts

apps/frontend/
├── test/
│   ├── unit/
│   │   ├── hooks/
│   │   ├── components/
│   │   └── utils/
│   ├── integration/
│   │   ├── api/
│   │   └── rbac/
│   └── e2e/
│       └── critical-flows/

packages/
├── tax-engine/
│   └── test/
├── ledger/
│   └── test/
├── compliance/
│   └── test/
└── contracts/
    └── test/
```

---

## Backend Testing (Jest + Supertest)

### Test Configuration

```typescript
// apps/backend/jest.config.ts
export default {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  testMatch: ['**/*.spec.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/main.ts'
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  testTimeout: 30000,
  maxWorkers: 4,
  moduleNameMapper: {
    '^@ovds/(.*)$': '<rootDir>/../packages/$1/src'
  }
};
```

### Test Setup (E2E)

```typescript
// apps/backend/test/e2e.setup.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../src/app.module';
import { ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';

let app: INestApplication;
let prisma: PrismaService;

beforeAll(async () => {
  // Create test app
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule]
  }).compile();

  app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.setGlobalPrefix('api/v1');
  
  await app.init();
  
  prisma = app.get(PrismaService);
  
  // Clean test database
  await cleanDatabase(prisma);
  
  // Seed test data
  await seedTestData(prisma);
});

afterAll(async () => {
  await app.close();
});

export { app, prisma, request };
```

### Database Test Utilities

```typescript
// apps/backend/test/utils/database.ts
export async function cleanDatabase(prisma: PrismaService): Promise<void> {
  // Delete in reverse dependency order
  const models = [
    'auditLog',
    'disasterDisbursement',
    'disasterDonation',
    'transparencyReport',
    'disasterFundAccount',
    'fiscalTransactionItem',
    'fiscalTransaction',
    'accountingLedger',
    'legalDocument',
    'universalEntity',
    'company',
    'tenant',
    'tenantModule'
  ];

  for (const model of models) {
    await (prisma as any)[model].deleteMany({});
  }
}

export async function seedTestData(prisma: PrismaService): Promise<TestData> {
  // Create test company
  const company = await prisma.company.create({
    data: {
      name: 'Test Company PLC',
      tin: 'ET-11111111-1',
      faydaId: '111111111111',
      subdomain: 'test',
      accountingStandard: 'IFRS'
    }
  });

  // Create test entities
  const seller = await prisma.universalEntity.create({
    data: {
      tin: 'ET-12345678-9',
      faydaId: '123456789012',
      entityType: 'TAXPAYER',
      accountingStandard: 'IFRS',
      legalName: 'Seller Company PLC',
      companyId: company.id,
      status: 'ACTIVE'
    }
  });

  const buyer = await prisma.universalEntity.create({
    data: {
      tin: 'ET-98765432-1',
      faydaId: '987654321098',
      entityType: 'TAXPAYER',
      accountingStandard: 'IFRS',
      legalName: 'Buyer Company PLC',
      companyId: company.id,
      status: 'ACTIVE'
    }
  });

  // Create test users with roles
  const taxpayerUser = await createTestUser(prisma, {
    entityId: seller.id,
    roles: [Role.TAXPAYER],
    permissions: getPermissionsForRole(Role.TAXPAYER)
  });

  const morOfficer = await createTestUser(prisma, {
    entityId: buyer.id,
    roles: [Role.MOR_OFFICER],
    permissions: getPermissionsForRole(Role.MOR_OFFICER)
  });

  const adminUser = await createTestUser(prisma, {
    entityId: seller.id,
    roles: [Role.ADMIN],
    permissions: getPermissionsForRole(Role.ADMIN)
  });

  return { company, seller, buyer, taxpayerUser, morOfficer, adminUser };
}
```

---

## Unit Tests - Pure Business Logic

### Tax Engine Tests

```typescript
// packages/tax-engine/test/vat-calculation.spec.ts
describe('VAT Calculation', () => {
  let taxEngine: TaxEngineService;

  beforeEach(() => {
    taxEngine = new TaxEngineService();
  });

  describe('Standard VAT (15%)', () => {
    it('should calculate VAT correctly for standard-rated items', () => {
      const items = [{
        code: 'LAPTOP-001',
        name: 'Laptop Computer',
        quantity: 2,
        unitPrice: 50000,
        discountPercent: 0,
        vatRate: 15,
        whtRate: 0,
        exciseRate: 0
      }];

      const result = taxEngine.calculateVAT(items);
      
      expect(result.subtotal).toBe(100000);
      expect(result.vatTotal).toBe(15000);
      expect(result.grandTotal).toBe(115000);
    });

    it('should apply discount before VAT calculation', () => {
      const items = [{
        code: 'PHONE-001',
        name: 'Smartphone',
        quantity: 1,
        unitPrice: 30000,
        discountPercent: 10,
        vatRate: 15,
        whtRate: 0,
        exciseRate: 0
      }];

      const result = taxEngine.calculateVAT(items);
      
      // Discount: 30000 * 10% = 3000
      // Taxable: 30000 - 3000 = 27000
      // VAT: 27000 * 15% = 4050
      expect(result.subtotal).toBe(27000);
      expect(result.vatTotal).toBe(4050);
      expect(result.grandTotal).toBe(31050);
    });

    it('should handle multiple items with different VAT rates', () => {
      const items = [
        { code: 'A', name: 'Standard Item', quantity: 1, unitPrice: 10000, discountPercent: 0, vatRate: 15, whtRate: 0, exciseRate: 0 },
        { code: 'B', name: 'Zero-rated Item', quantity: 2, unitPrice: 5000, discountPercent: 0, vatRate: 0, whtRate: 0, exciseRate: 0 },
        { code: 'C', name: 'Exempt Item', quantity: 1, unitPrice: 8000, discountPercent: 0, vatRate: 0, whtRate: 0, exciseRate: 0 }
      ];

      const result = taxEngine.calculateVAT(items);
      
      expect(result.subtotal).toBe(28000);
      expect(result.vatTotal).toBe(1500); // Only on standard item
      expect(result.grandTotal).toBe(29500);
    });

    it('should calculate WHT correctly', () => {
      const items = [{
        code: 'SERVICE-001',
        name: 'Consulting Service',
        quantity: 1,
        unitPrice: 100000,
        discountPercent: 0,
        vatRate: 15,
        whtRate: 2,
        exciseRate: 0
      }];

      const result = taxEngine.calculateWHT(items);
      
      expect(result.whtTotal).toBe(2000); // 100000 * 2%
    });

    it('should calculate excise tax correctly', () => {
      const items = [{
        code: 'ALCOHOL-001',
        name: 'Premium Whiskey',
        quantity: 10,
        unitPrice: 500,
        discountPercent: 0,
        vatRate: 15,
        whtRate: 0,
        exciseRate: 50 // 50% excise
      }];

      const result = taxEngine.calculateExcise(items);
      
      expect(result.exciseTotal).toBe(2500); // 5000 * 50%
    });
  });

  describe('Edge cases', () => {
    it('should throw on negative quantity', () => {
      expect(() => taxEngine.calculateVAT([{
        code: 'TEST', name: 'Test', quantity: -1, unitPrice: 100, discountPercent: 0, vatRate: 15, whtRate: 0, exciseRate: 0
      }])).toThrow('Quantity must be positive');
    });

    it('should throw on VAT rate > 100', () => {
      expect(() => taxEngine.calculateVAT([{
        code: 'TEST', name: 'Test', quantity: 1, unitPrice: 100, discountPercent: 0, vatRate: 150, whtRate: 0, exciseRate: 0
      }])).toThrow('VAT rate must be between 0 and 100');
    });
  });
});
```

### IRN Generation Tests

```typescript
// apps/backend/test/unit/utils/irn-generator.spec.ts
describe('IRN Generator', () => {
  let irnService: IrnGenerationService;

  beforeEach(() => {
    irnService = new IrnGenerationService();
  });

  it('should generate valid IRN format', () => {
    const irn = irnService.generateIRN({
      sellerTin: 'ET-12345678-9',
      buyerTin: 'ET-98765432-1',
      items: [{ code: 'A', qty: 1, price: 1000, vat: 15 }],
      timestamp: new Date('2026-11-30T10:30:00Z')
    });

    expect(irn).toMatch(/^IRN-\d{8}-[A-F0-9]{8}$/);
    expect(irn).toContain('20261130'); // Date prefix
  });

  it('should generate unique IRNs for different invoices', () => {
    const irn1 = irnService.generateIRN({
      sellerTin: 'ET-12345678-9',
      buyerTin: 'ET-98765432-1',
      items: [{ code: 'A', qty: 1, price: 1000, vat: 15 }],
      timestamp: new Date('2026-11-30T10:30:00Z')
    });

    const irn2 = irnService.generateIRN({
      sellerTin: 'ET-12345678-9',
      buyerTin: 'ET-98765432-1',
      items: [{ code: 'B', qty: 1, price: 2000, vat: 15 }],
      timestamp: new Date('2026-11-30T10:30:00Z')
    });

    expect(irn1).not.toBe(irn2);
  });

  it('should generate same IRN for identical invoice data', () => {
    const data = {
      sellerTin: 'ET-12345678-9',
      buyerTin: 'ET-98765432-1',
      items: [{ code: 'A', qty: 1, price: 1000, vat: 15 }],
      timestamp: new Date('2026-11-30T10:30:00Z')
    };

    const irn1 = irnService.generateIRN(data);
    const irn2 = irnService.generateIRN(data);

    expect(irn1).toBe(irn2);
  });
});
```

---

## Integration Tests - Service + Database

### Fiscal Module Integration Tests

```typescript
// apps/backend/test/integration/modules/fiscal/fiscal.integration.spec.ts
describe('Fiscal Module Integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let fiscalService: FiscalService;
  let token: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();

    prisma = app.get(PrismaService);
    fiscalService = app.get(FiscalService);

    // Get auth token for taxpayer
    token = await getAuthToken(app, 'taxpayer');
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await cleanDatabase(prisma);
    await seedTestData(prisma);
  });

  describe('POST /fiscal/invoices', () => {
    it('should create invoice with valid IRN and QR code', async () => {
      const invoiceDto = createValidInvoiceDto();

      const response = await request(app.getHttpServer())
        .post('/api/v1/fiscal/invoices')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', uuidv4())
        .send(invoiceDto)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.irn).toMatch(/^IRN-\d{8}-[A-F0-9]{8}$/);
      expect(response.body.data.qrCodeBase64).toBeDefined();
      expect(response.body.data.digitalSignature).toBeDefined();
      expect(response.body.data.status).toBe('SUBMITTED');

      // Verify in database
      const invoice = await prisma.fiscalTransaction.findUnique({
        where: { irn: response.body.data.irn },
        include: { items: true }
      });
      expect(invoice).toBeDefined();
      expect(invoice!.items).toHaveLength(invoiceDto.items.length);
    });

    it('should reject duplicate IRN (idempotency)', async () => {
      const invoiceDto = createValidInvoiceDto();
      const idempotencyKey = uuidv4();

      // First request
      await request(app.getHttpServer())
        .post('/api/v1/fiscal/invoices')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', idempotencyKey)
        .send(invoiceDto)
        .expect(201);

      // Second request with same idempotency key
      const response = await request(app.getHttpServer())
        .post('/api/v1/fiscal/invoices')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', idempotencyKey)
        .send(invoiceDto)
        .expect(409);

      expect(response.body.error.code).toBe('IDEMPOTENCY_CONFLICT');
    });

    it('should validate buyer TIN exists', async () => {
      const invoiceDto = createValidInvoiceDto({ buyerTin: 'ET-99999999-9' });

      const response = await request(app.getHttpServer())
        .post('/api/v1/fiscal/invoices')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', uuidv4())
        .send(invoiceDto)
        .expect(404);

      expect(response.body.error.code).toBe('TIN_NOT_FOUND');
    });

    it('should enforce RBAC - taxpayer can only create for own company', async () => {
      // Login as different taxpayer
      const otherToken = await getAuthToken(app, 'other-taxpayer');
      const invoiceDto = createValidInvoiceDto({ sellerTin: 'ET-11111111-1' });

      const response = await request(app.getHttpServer())
        .post('/api/v1/fiscal/invoices')
        .set('Authorization', `Bearer ${otherToken}`)
        .set('Idempotency-Key', uuidv4())
        .send(invoiceDto)
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('GET /fiscal/invoices/:irn/validate', () => {
    it('should validate correct IRN', async () => {
      // Create invoice first
      const createResponse = await request(app.getHttpServer())
        .post('/api/v1/fiscal/invoices')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', uuidv4())
        .send(createValidInvoiceDto())
        .expect(201);

      const irn = createResponse.body.data.irn;

      // Validate
      const response = await request(app.getHttpServer())
        .post(`/api/v1/fiscal/invoices/${irn}/validate`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.valid).toBe(true);
      expect(response.body.data.irn).toBe(irn);
    });

    it('should reject invalid IRN format', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/fiscal/invoices/INVALID-IRN/validate')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
```

### Disaster Fund Integration Tests

```typescript
// apps/backend/test/integration/modules/disaster-fund/disaster-fund.integration.spec.ts
describe('Disaster Fund Module Integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let donorToken: string;
  let morToken: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();

    prisma = app.get(PrismaService);
    donorToken = await getAuthToken(app, 'taxpayer');
    morToken = await getAuthToken(app, 'mor-officer');
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await cleanDatabase(prisma);
    await seedTestData(prisma);
  });

  describe('POST /disaster-fund/donations/initiate', () => {
    it('should initiate Telebirr donation', async () => {
      const donationDto = {
        donorTin: 'ET-12345678-9',
        amount: 10000,
        currency: 'ETB',
        paymentChannel: 'TELEBIRR',
        donorEmail: 'donor@example.com'
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/disaster-fund/donations/initiate')
        .set('Authorization', `Bearer ${donorToken}`)
        .set('Idempotency-Key', uuidv4())
        .send(donationDto)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.donationId).toMatch(/^DON-\d{8}-\d{3}$/);
      expect(response.body.data.paymentInstructions.type).toBe('TELEBIRR');
      expect(response.body.data.paymentInstructions.ussdCode).toBeDefined();
    });

    it('should initiate bank donation with ISO 20022 payload', async () => {
      const donationDto = {
        donorTin: 'ET-12345678-9',
        amount: 50000,
        currency: 'ETB',
        paymentChannel: 'BANK'
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/disaster-fund/donations/initiate')
        .set('Authorization', `Bearer ${donorToken}`)
        .set('Idempotency-Key', uuidv4())
        .send(donationDto)
        .expect(201);

      expect(response.body.data.paymentInstructions.type).toBe('BANK');
      expect(response.body.data.paymentInstructions.xmlPayload).toBeDefined();
      
      // Verify ISO 20022 pain.001 structure
      const xml = response.body.data.paymentInstructions.xmlPayload;
      expect(xml).toContain('<Document');
      expect(xml).toContain('pain.001');
      expect(xml).toContain('ET-12345678-9'); // Debtor TIN
    });
  });

  describe('Webhook /disaster-fund/webhook/telebirr', () => {
    it('should confirm donation on successful payment', async () => {
      // First initiate donation
      const initiateResponse = await request(app.getHttpServer())
        .post('/api/v1/disaster-fund/donations/initiate')
        .set('Authorization', `Bearer ${donorToken}`)
        .set('Idempotency-Key', uuidv4())
        .send({
          donorTin: 'ET-12345678-9',
          amount: 10000,
          paymentChannel: 'TELEBIRR'
        })
        .expect(201);

      const paymentRef = initiateResponse.body.data.paymentReference;

      // Simulate Telebirr webhook
      const webhookPayload = {
        paymentId: paymentRef,
        status: 'COMPLETED',
        amount: 10000,
        currency: 'ETB',
        payerTin: 'ET-12345678-9',
        completedAt: new Date().toISOString()
      };

      const signature = generateHmacSignature(webhookPayload, config.telebirrWebhookSecret);

      const response = await request(app.getHttpServer())
        .post('/api/v1/disaster-fund/webhook/telebirr')
        .set('X-Signature', signature)
        .send(webhookPayload)
        .expect(200);

      expect(response.body.success).toBe(true);

      // Verify donation confirmed with IRN and receipt
      const donation = await prisma.disasterDonation.findUnique({
        where: { paymentReference: paymentRef }
      });
      
      expect(donation!.status).toBe('RECEIPT_ISSUED');
      expect(donation!.irn).toMatch(/^IRN-\d{8}-[A-F0-9]{8}$/);
      expect(donation!.receiptIrn).toMatch(/^REC-IRN-\d{8}-[A-F0-9]{8}$/);
      expect(donation!.qrCodeBase64).toBeDefined();
      expect(donation!.digitalSignature).toBeDefined();
    });

    it('should reject webhook with invalid signature', async () => {
      const webhookPayload = { paymentId: 'fake', status: 'COMPLETED' };
      const invalidSignature = 'invalid-signature';

      const response = await request(app.getHttpServer())
        .post('/api/v1/disaster-fund/webhook/telebirr')
        .set('X-Signature', invalidSignature)
        .send(webhookPayload)
        .expect(401);

      expect(response.body.error.code).toBe('SIGNATURE_INVALID');
    });
  });

  describe('GET /disaster-fund/dashboard (public)', () => {
    it('should return public dashboard without auth', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/disaster-fund/dashboard')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.fundName).toBe('National Disaster Relief Fund');
      expect(response.body.data.currentBalance).toBeDefined();
      expect(response.body.data.totalDonationsReceived).toBeDefined();
      expect(response.body.data.recentDonations).toBeInstanceOf(Array);
    });
  });

  describe('MoR Disbursement Workflow', () => {
    it('should allow MoR officer to request disbursement', async () => {
      const disbursementDto = {
        beneficiaryTin: 'ET-55555555-5',
        beneficiaryName: 'Relief Organization',
        purpose: 'Emergency food supplies for flood victims',
        amount: 1000000,
        currency: 'ETB'
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/disaster-fund/disbursements')
        .set('Authorization', `Bearer ${morToken}`)
        .set('Idempotency-Key', uuidv4())
        .send(disbursementDto)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.disbursementId).toMatch(/^DISB-\d{8}-\d{3}$/);
      expect(response.body.data.status).toBe('PENDING_APPROVAL');
    });

    it('should reject disbursement exceeding fund balance', async () => {
      const disbursementDto = {
        beneficiaryTin: 'ET-55555555-5',
        beneficiaryName: 'Relief Organization',
        purpose: 'Large disbursement',
        amount: 999999999,
        currency: 'ETB'
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/disaster-fund/disbursements')
        .set('Authorization', `Bearer ${morToken}`)
        .set('Idempotency-Key', uuidv4())
        .send(disbursementDto)
        .expect(400);

      expect(response.body.error.code).toBe('INSUFFICIENT_FUND');
    });
  });
});
```

---

## Event Bus Testing

```typescript
// apps/backend/test/integration/event-bus/event-bus.integration.spec.ts
describe('Event Bus Integration', () => {
  let eventBus: EventBus;
  let kafka: KafkaContainer;
  let schemaRegistry: SchemaRegistryContainer;

  beforeAll(async () => {
    // Start test containers
    kafka = await new KafkaContainer().start();
    schemaRegistry = await new SchemaRegistryContainer(kafka).start();
    
    eventBus = new EventBus({
      brokers: [kafka.getBootstrapServer()],
      schemaRegistryUrl: schemaRegistry.getUrl()
    });
  });

  afterAll(async () => {
    await eventBus.shutdown();
    await kafka.stop();
    await schemaRegistry.stop();
  });

  it('should publish and consume Invoice.Created event', async () => {
    const receivedEvents: InvoiceCreatedEvent[] = [];
    
    await eventBus.subscribe(
      'ovds.invoice.created',
      'test-consumer',
      async (event) => receivedEvents.push(event)
    );

    const testEvent: InvoiceCreatedEvent = {
      type: 'Invoice.Created',
      payload: {
        irn: 'IRN-20261130-A1B2C3D4',
        sellerTin: 'ET-12345678-9',
        buyerTin: 'ET-98765432-1',
        amount: 15000
      },
      timestamp: new Date(),
      correlationId: uuidv4()
    };

    await eventBus.publish(testEvent);

    // Wait for consumption
    await waitFor(() => receivedEvents.length === 1, 5000);

    expect(receivedEvents[0]).toEqual(testEvent);
  });

  it('should handle dead letter queue for failed events', async () => {
    const dlqEvents: any[] = [];
    
    await eventBus.subscribe('ovds.dlq', 'test-dlq', async (event) => {
      dlqEvents.push(event);
    });

    // Publish to non-existent topic (will fail)
    await eventBus.publish({
      type: 'NonExistent.Event',
      payload: { test: true },
      timestamp: new Date()
    });

    await waitFor(() => dlqEvents.length > 0, 5000);
    
    expect(dlqEvents[0].headers.originalTopic).toBeDefined();
    expect(dlqEvents[0].headers.errorMessage).toBeDefined();
  });
});
```

---

## Frontend Testing (Vitest + React Testing Library)

### Hook Tests

```typescript
// apps/frontend/src/hooks/__tests__/usePermissions.test.ts
import { renderHook, act } from '@testing-library/react';
import { AuthProvider } from '../../rbac/AuthContext';
import { usePermissions } from '../usePermissions';

const mockUser = {
  roles: [Role.TAXPAYER, Role.SALES],
  permissions: [Permission.INVOICE_CREATE, Permission.INVOICE_READ, Permission.VAT_FILE]
};

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider initialUser={mockUser}>
    {children}
  </AuthProvider>
);

describe('usePermissions', () => {
  it('should return correct permission checks', () => {
    const { result } = renderHook(() => usePermissions(), { wrapper });

    expect(result.current.canCreateInvoice()).toBe(true);
    expect(result.current.canApproveInvoice()).toBe(false);
    expect(result.current.canFileVat()).toBe(true);
    expect(result.current.canViewFinancials()).toBe(false);
  });

  it('should return correct role checks', () => {
    const { result } = renderHook(() => usePermissions(), { wrapper });

    expect(result.current.isTaxpayer()).toBe(true);
    expect(result.current.isMoROfficer()).toBe(false);
    expect(result.current.isAuditor()).toBe(false);
    expect(result.current.isAdmin()).toBe(false);
  });

  it('should check hierarchy correctly', () => {
    const { result } = renderHook(() => usePermissions(), { wrapper });

    expect(result.current.isAtLeastFinance()).toBe(false);
    expect(result.current.isAtLeastMoR()).toBe(false);
  });
});
```

### Component Tests

```typescript
// apps/frontend/src/components/invoice/__tests__/InvoiceActions.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { InvoiceActions } from '../InvoiceActions';
import { AuthProvider } from '../../rbac/AuthContext';

const mockInvoice = {
  id: 'inv-1',
  irn: 'IRN-20261130-A1B2C3D4',
  status: 'SUBMITTED',
  sellerTin: 'ET-12345678-9',
  totalAmount: 15000
};

const taxpayerWrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider initialUser={{
    roles: [Role.TAXPAYER],
    permissions: [Permission.INVOICE_CREATE, Permission.INVOICE_READ, Permission.INVOICE_SUBMIT]
  }}>
    {children}
  </AuthProvider>
);

const morWrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider initialUser={{
    roles: [Role.MOR_OFFICER],
    permissions: [Permission.INVOICE_READ, Permission.INVOICE_APPROVE, Permission.INVOICE_VERIFY_IRN]
  }}>
    {children}
  </AuthProvider>
);

describe('InvoiceActions', () => {
  it('shows create/submit for taxpayer', () => {
    render(<InvoiceActions invoice={mockInvoice} />, { wrapper: taxpayerWrapper });
    
    expect(screen.getByText('Create Invoice')).toBeInTheDocument();
    expect(screen.getByText('Submit')).toBeInTheDocument();
    expect(screen.queryByText('Approve')).not.toBeInTheDocument();
  });

  it('shows approve for MoR officer', () => {
    render(<InvoiceActions invoice={mockInvoice} />, { wrapper: morWrapper });
    
    expect(screen.getByText('Approve')).toBeInTheDocument();
    expect(screen.getByText('Verify IRN')).toBeInTheDocument();
    expect(screen.queryByText('Create Invoice')).not.toBeInTheDocument();
  });

  it('calls onApprove when approve clicked', () => {
    const onApprove = vi.fn();
    render(<InvoiceActions invoice={mockInvoice} onApprove={onApprove} />, { wrapper: morWrapper });
    
    fireEvent.click(screen.getByText('Approve'));
    
    expect(onApprove).toHaveBeenCalledWith('inv-1');
  });
});
```

---

## E2E Testing (Playwright)

### Critical User Flows

```typescript
// apps/frontend/e2e/critical-flows.spec.ts
import { test, expect } from '@playwright/test';

test.describe('VAT Invoice Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('[data-testid=email]', 'taxpayer@test.com');
    await page.fill('[data-testid=password]', 'password123');
    await page.click('[data-testid=login-button]');
    await expect(page).toHaveURL('/dashboard');
  });

  test('should create and submit VAT invoice', async ({ page }) => {
    // Navigate to invoice creation
    await page.click('[data-testid=nav-invoices]');
    await page.click('[data-testid=create-invoice-button]');
    
    // Fill invoice form
    await page.fill('[data-testid=buyer-tin]', 'ET-98765432-1');
    await page.selectOption('[data-testid=payment-channel]', 'BANK');
    
    // Add line item
    await page.click('[data-testid=add-line-button]');
    await page.fill('[data-testid=item-code-0]', 'LAPTOP-001');
    await page.fill('[data-testid=item-name-0]', 'Laptop Computer');
    await page.fill('[data-testid=quantity-0]', '2');
    await page.fill('[data-testid=unit-price-0]', '50000');
    await page.fill('[data-testid=vat-rate-0]', '15');
    
    // Submit
    await page.click('[data-testid=submit-invoice-button]');
    
    // Verify success
    await expect(page.locator('[data-testid=success-toast]')).toContainText('Invoice submitted');
    
    // Verify IRN displayed
    const irn = await page.locator('[data-testid=invoice-irn]').textContent();
    expect(irn).toMatch(/^IRN-\d{8}-[A-F0-9]{8}$/);
    
    // Verify QR code
    await expect(page.locator('[data-testid=invoice-qr]')).toBeVisible();
  });

  test('should validate IRN on public verification page', async ({ page }) => {
    // First create invoice to get valid IRN
    const irn = await createInvoiceViaApi();
    
    // Visit public verification
    await page.goto(`/verify/invoice/${irn}`);
    
    await expect(page.locator('[data-testid=verification-result]')).toContainText('Valid');
    await expect(page.locator('[data-testid=invoice-details]')).toBeVisible();
  });
});

test.describe('Disaster Fund Donation Flow', () => {
  test('should complete Telebirr donation end-to-end', async ({ page }) => {
    await page.goto('/disaster-fund/donate');
    
    await page.fill('[data-testid=donation-amount]', '10000');
    await page.selectOption('[data-testid=payment-channel]', 'TELEBIRR');
    await page.fill('[data-testid=donor-email]', 'donor@test.com');
    
    await page.click('[data-testid=donate-button]');
    
    // Should show USSD instructions
    await expect(page.locator('[data-testid=ussd-instructions]')).toBeVisible();
    await expect(page.locator('[data-testid=ussd-code]')).toContainText('*888*');
    
    // Simulate payment completion via webhook
    await completeTelebirrPaymentViaWebhook(page);
    
    // Should show receipt
    await expect(page.locator('[data-testid=donation-receipt]')).toBeVisible();
    await expect(page.locator('[data-testid=receipt-irn]')).toContainText('REC-IRN-');
    await expect(page.locator('[data-testid=receipt-qr]')).toBeVisible();
  });
});
```

---

## Contract Testing (Pact)

```typescript
// apps/backend/test/contracts/fiscal.pact.spec.ts
import { Pact } from '@pact-foundation/pact';
import { FiscalApiClient } from '../../src/clients/fiscal-api.client';

const provider = new Pact({
  consumer: 'Frontend Portal',
  provider: 'Fiscal Service',
  port: 1234,
  log: path.resolve(process.cwd(), 'logs', 'pact.log'),
  dir: path.resolve(process.cwd(), 'pacts'),
  spec: 2
});

describe('Fiscal API Contract', () => {
  let client: FiscalApiClient;

  beforeAll(() => provider.setup());
  afterAll(() => provider.finalize());

  beforeEach(() => {
    client = new FiscalApiClient('http://localhost:1234');
  });

  describe('GET /fiscal/invoices/:irn/validate', () => {
    it('should return valid response for valid IRN', async () => {
      await provider.addInteraction({
        state: 'an invoice with IRN IRN-20261130-A1B2C3D4 exists',
        uponReceiving: 'a request to validate IRN',
        withRequest: {
          method: 'POST',
          path: '/api/v1/fiscal/invoices/IRN-20261130-A1B2C3D4/validate',
          headers: {
            'Authorization': 'Bearer valid-token',
            'Content-Type': 'application/json'
          }
        },
        willRespondWith: {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
          body: {
            success: true,
            data: {
              valid: true,
              irn: 'IRN-20261130-A1B2C3D4',
              status: 'APPROVED',
              sellerTin: 'ET-12345678-9',
              buyerTin: 'ET-98765432-1',
              totalAmount: 15000,
              validatedAt: '2026-11-30T10:30:00Z'
            },
            metadata: {
              requestId: like(uuidRegex),
              timestamp: like(isoDateRegex),
              version: 'v1',
              actorTin: 'ET-12345678-9',
              processingTimeMs: like(integer)
            }
          }
        }
      });

      const response = await client.validateIrn('IRN-20261130-A1B2C3D4', 'valid-token');
      
      expect(response.valid).toBe(true);
      expect(response.irn).toBe('IRN-20261130-A1B2C3D4');
    });
  });
});
```

---

## CI/CD Test Pipeline

```yaml
# .github/workflows/test.yml
name: Test Suite

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  lint-and-typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v1
      - run: bun install
      - run: bun run lint
      - run: bun run typecheck

  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v1
      - run: bun install
      - run: bun test --filter=@ovds/tax-engine --filter=@ovds/ledger --filter=@ovds/compliance

  integration-tests:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_DB: ovds_test
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
        ports: [5432:5432]
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      redis:
        image: redis:7
        ports: [6379:6379]
      kafka:
        image: confluentinc/cp-kafka:7.5.0
        env:
          KAFKA_BROKER_ID: 1
          KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
          KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://localhost:9092
        ports: [9092:9092]
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v1
      - run: bun install
      - run: bun run db:migrate:test
      - run: bun test --filter=apps/backend --testPathPattern=integration

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v1
      - run: bun install
      - run: bun run build
      - run: bun run test:e2e --filter=apps/backend
      - run: bun run test:e2e --filter=apps/frontend

  contract-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v1
      - run: bun install
      - run: bun test --filter=apps/backend --testPathPattern=contracts
      - run: bun test --filter=apps/frontend --testPathPattern=contracts

  compliance-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v1
      - run: bun install
      - run: bun test --filter=packages/compliance
```

---

## Test Data Factories

```typescript
// apps/backend/test/fixtures/invoice.fixture.ts
export function createValidInvoiceDto(overrides: Partial<CreateInvoiceRequest> = {}): CreateInvoiceRequest {
  return {
    transactionType: 'SALES_INVOICE',
    sellerTin: 'ET-12345678-9',
    buyerTin: 'ET-98765432-1',
    subtotal: 12750,
    vatAmount: 2250,
    whtAmount: 0,
    customsDuty: 0,
    totalAmount: 15000,
    currency: 'ETB',
    paymentChannel: 'BANK',
    taxPeriod: '2026-11',
    items: [
      {
        itemCode: 'LAPTOP-001',
        itemName: 'Laptop Computer',
        quantity: 1,
        unitOfMeasure: 'EA',
        unitPrice: 12750,
        discountPercent: 0,
        vatRate: 15,
        whtRate: 0,
        exciseRate: 0
      }
    ],
    ...overrides
  };
}

export function createDonationDto(overrides: Partial<DonationInitiationRequest> = {}): DonationInitiationRequest {
  return {
    donorTin: 'ET-12345678-9',
    amount: 10000,
    currency: 'ETB',
    paymentChannel: 'TELEBIRR',
    donorEmail: 'donor@example.com',
    ...overrides
  };
}
```

---

## Related Skills

- `ovds-nestjs-backend` — Controller and service implementations under test
- `ovds-database-schema` — Prisma test utilities and fixtures
- `ovds-rbac` — Guard and permission testing
- `ovds-api-spec` — Contract testing against OpenAPI spec
- `ovds-aabe-validation` — Compliance validation testing
- `ovds-docker-cicd` — Test pipeline in CI/CD
- `ovds-system-integration` — Event bus and Kafka testing