---
name: ovds-external-integrations
description: External actor integrations for OVDS ecosystem - 13+ actors including ECMA, Ministries (Industry, Agriculture), Telecom (Ethio Telecom/Telebirr, Safaricom/M-Pesa), National ID (Fayda), Transport/Logistics, Public Procurement external-auditor. Use when building API connectors, webhook handlers, data synchronization, or compliance workflows for any external institutional actor.
---

# OVDS External Actor Integrations

You are implementing integrations for **13+ institutional actors** that interact with the OVDS ecosystem. Each actor has specific APIs, data formats, authentication methods, and compliance requirements.

---

## Actor Catalog

| # | Actor | Category | Integration Type | Key Standards |
|---|-------|----------|------------------|---------------|
| 1 | **ECMA** (Ethiopian Capital Market external-auditor) | Regulator | REST + Webhooks | IFRS, ISA, ISO 20022 |
| 2 | **Ministry of Industry** | Ministry | REST + Batch | UBL 2.1, IPSAS |
| 3 | **Ministry of Agriculture** | Ministry | REST + Batch | UBL 2.1, IPSAS |
| 4 | **Ethio Telecom / Telebirr** | Telecom/Payment | REST + USSD + Webhooks | ISO 20022, PCI-DSS |
| 5 | **Safaricom / M-Pesa** | Telecom/Payment | REST + Webhooks | ISO 20022, PCI-DSS |
| 6 | **Fayda National ID** | Identity | REST + OIDC | OpenID Connect, OAuth 2.1 |
| 7 | **Transport/Logistics Authorities** | Regulator | REST + Webhooks | UBL 2.1 (E-Waybill) |
| 8 | **Public Procurement external-auditor (PPA)** | Regulator | REST + Batch | IPSAS, UBL 2.1 |
| 9 | **ERCA** (Ethiopian Revenues & Customs external-auditor) | Tax/Customs | REST + Webhooks | UBL 2.1, IFRS, ISO 20022 |
| 10 | **Ministry of Revenue (MoR)** | Tax external-auditor | REST + Webhooks | UBL 2.1, IFRS, IPSAS |
| 11 | **Bureau of Justice** | Legal | REST + Batch | IPSAS, Legal XML |
| 12 | **Land Administration** | Registry | REST + Webhooks | IPSAS, GeoJSON |
| 13 | **Insurance Companies** | Financial | REST + Webhooks | IFRS 17, ISO 20022 |
| 14 | **AABE** (Addis Ababa Stock Exchange) | Capital Market | REST + Webhooks | IFRS, ISA, ISO 20022 |
| 15 | **External Auditors** | Assurance | REST + SFTP | ISA, XBRL |

---

## Integration Architecture

### Central Integration Layer (packages/integration)

```
packages/integration/
├── src/
│   ├── actors/
│   │   ├── ecma/
│   │   ├── ministries/
│   │   ├── telecom/
│   │   ├── fayda/
│   │   ├── transport/
│   │   ├── ppa/
│   │   ├──erca/
│   │   ├── mor/
│   │   ├── justice/
│   │   ├── land/
│   │   ├── insurance/
│   │   ├── aabe/
│   │   └── auditors/
│   ├── adapters/
│   │   ├── HttpAdapter.ts
│   │   ├── WebhookAdapter.ts
│   │   ├── BatchAdapter.ts
│   │   └── UssdAdapter.ts
│   ├── transformers/
│   │   ├── UblTransformer.ts
│   │   ├── Iso20022Transformer.ts
│   │   ├── IfrsTransformer.ts
│   │   └── IpsasTransformer.ts
│   ├── security/
│   │   ├── MtlsClient.ts
│   │   ├── JwtValidator.ts
│   │   └── SignatureVerifier.ts
│   └── IntegrationRegistry.ts
```

### Base Integration Interface

```typescript
// packages/integration/src/IntegrationInterface.ts
export interface ExternalActorIntegration {
  readonly actorCode: string;           // e.g., 'ECMA', 'TELEBIRR', 'FAYDA'
  readonly actorName: string;
  readonly category: ActorCategory;
  readonly authMethod: AuthMethod;
  readonly protocols: Protocol[];
  readonly dataFormats: DataFormat[];
  
  // Core operations
  initialize(config: ActorConfig): Promise<void>;
  healthCheck(): Promise<HealthStatus>;
  
  // Data synchronization
  syncEntities?(params: SyncParams): Promise<SyncResult>;
  syncTransactions?(params: SyncParams): Promise<SyncResult>;
  syncDocuments?(params: SyncParams): Promise<SyncResult>;
  
  // Webhook handling
  handleWebhook(payload: WebhookPayload, signature: string): Promise<WebhookResult>;
  
  // Compliance
  validateCompliance(data: any): Promise<ComplianceResult>;
  generateReport(period: Period): Promise<Report>;
}

export enum ActorCategory {
  REGULATOR = 'REGULATOR',
  MINISTRY = 'MINISTRY',
  TELECOM_PAYMENT = 'TELECOM_PAYMENT',
  IDENTITY = 'IDENTITY',
  TRANSPORT = 'TRANSPORT',
  PROCUREMENT = 'PROCUREMENT',
  TAX_CUSTOMS = 'TAX_CUSTOMS',
  LEGAL = 'LEGAL',
  LAND_REGISTRY = 'LAND_REGISTRY',
  FINANCIAL = 'FINANCIAL',
  CAPITAL_MARKET = 'CAPITAL_MARKET',
  ASSURANCE = 'ASSURANCE'
}

export enum AuthMethod {
  MTLS = 'MTLS',
  OAUTH2_CLIENT_CREDENTIALS = 'OAUTH2_CLIENT_CREDENTIALS',
  OAUTH2_AUTHORIZATION_CODE = 'OAUTH2_AUTHORIZATION_CODE',
  OIDC = 'OIDC',
  API_KEY = 'API_KEY',
  JWT_BEARER = 'JWT_BEARER',
  BASIC_AUTH = 'BASIC_AUTH'
}

export enum Protocol {
  REST = 'REST',
  GRAPHQL = 'GRAPHQL',
  GRPC = 'GRPC',
  WEBSOCKET = 'WEBSOCKET',
  USSD = 'USSD',
  SFTP = 'SFTP',
  MESSAGE_QUEUE = 'MESSAGE_QUEUE'
}

export enum DataFormat {
  JSON = 'JSON',
  XML_UBL21 = 'XML_UBL21',
  ISO20022_XML = 'ISO20022_XML',
  CSV = 'CSV',
  XBRL = 'XBRL',
  GEOJSON = 'GEOJSON'
}
```

---

## Actor-Specific Implementations

### 1. ECMA (Ethiopian Capital Market external-auditor)

```typescript
// packages/integration/src/actors/ecma/EcmaIntegration.ts
@Injectable()
export class EcmaIntegration implements ExternalActorIntegration {
  readonly actorCode = 'ECMA';
  readonly actorName = 'Ethiopian Capital Market external-auditor';
  readonly category = ActorCategory.CAPITAL_MARKET;
  readonly authMethod = AuthMethod.MTLS;
  readonly protocols = [Protocol.REST, Protocol.WEBSOCKET];
  readonly dataFormats = [DataFormat.JSON, DataFormat.XBRL, DataFormat.ISO20022_XML];

  private client: MtlsClient;
  private xbrlValidator: XbrlValidator;

  async initialize(config: ActorConfig): Promise<void> {
    this.client = new MtlsClient({
      baseUrl: config.baseUrl,
      certPath: config.certPath,
      keyPath: config.keyPath,
      caPath: config.caPath
    });
    this.xbrlValidator = new XbrlValidator(config.taxonomyPath);
  }

  // ECMA: Listed company financial statement submission (XBRL)
  async submitFinancialStatements(
    entityTin: string,
    statements: IFRSFinancialStatements,
    period: Period
  ): Promise<SubmissionResult> {
    const xbrlInstance = this.xbrlValidator.convertToXBRL(statements, 'IFRS');
    const validation = await this.xbrlValidator.validate(xbrlInstance);
    
    if (!validation.valid) {
      throw new ComplianceError('XBRL validation failed', validation.errors);
    }

    const response = await this.client.post('/api/v1/filings/financial-statements', {
      entityTin,
      period: period.toISOString(),
      framework: 'IFRS',
      xbrlInstance: xbrlInstance.toString(),
      auditorTin: statements.auditorTin,
      auditOpinion: statements.auditOpinion
    });

    // Publish event for audit trail
    await this.eventBus.publish({
      type: 'ECMA.Filing.Submitted',
      payload: { entityTin, period, filingId: response.filingId }
    });

    return { filingId: response.filingId, status: 'ACCEPTED' };
  }

  // ECMA: Real-time market data feed (WebSocket)
  async subscribeMarketData(symbols: string[], handler: (data: MarketData) => void): Promise<void> {
    const ws = await this.client.connectWebSocket('/api/v1/market-data/stream');
    ws.on('message', (msg) => {
      const data = JSON.parse(msg);
      if (symbols.includes(data.symbol)) handler(data);
    });
  }

  // ECMA: Corporate action notifications
  async handleWebhook(payload: WebhookPayload, signature: string): Promise<WebhookResult> {
    if (!this.verifySignature(payload, signature)) {
      return { success: false, error: 'Invalid signature' };
    }

    switch (payload.eventType) {
      case 'CORPORATE_ACTION':
        await this.processCorporateAction(payload.data);
        break;
      case 'LISTING_CHANGE':
        await this.updateListingStatus(payload.data);
        break;
      case 'SUSPENSION':
        await this.handleSuspension(payload.data);
        break;
    }
    return { success: true };
  }
}
```

### 2. Ethio Telecom / Telebirr

```typescript
// packages/integration/src/actors/telecom/TelebirrIntegration.ts
@Injectable()
export class TelebirrIntegration implements ExternalActorIntegration {
  readonly actorCode = 'TELEBIRR';
  readonly actorName = 'Ethio Telecom Telebirr';
  readonly category = ActorCategory.TELECOM_PAYMENT;
  readonly authMethod = AuthMethod.OAUTH2_CLIENT_CREDENTIALS;
  readonly protocols = [Protocol.REST, Protocol.USSD, Protocol.WEBSOCKET];
  readonly dataFormats = [DataFormat.JSON, DataFormat.ISO20022_XML];

  private oauthClient: OAuth2Client;
  private ussdGateway: UssdGateway;

  async initialize(config: ActorConfig): Promise<void> {
    this.oauthClient = new OAuth2Client({
      tokenUrl: config.tokenUrl,
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      scopes: ['payment:initiate', 'payment:query', 'wallet:balance']
    });
    this.ussdGateway = new UssdGateway(config.ussdConfig);
  }

  // Telebirr: Initiate VAT payment via mobile money
  async initiatePayment(payment: TelebirrPaymentRequest): Promise<PaymentResponse> {
    const token = await this.oauthClient.getAccessToken();
    
    const iso20022Message = this.isoTransformer.createPain001({
      debtorTin: payment.payerTin,
      creditorTin: 'ET-00000001-0', // MoR TIN
      amount: payment.amount,
      currency: 'ETB',
      endToEndId: payment.irn, // IRN as end-to-end ID
      remittanceInfo: `VAT Payment - ${payment.period} - IRN: ${payment.irn}`
    });

    const response = await this.client.post('/api/v1/payments/initiate', iso20022Message, {
      headers: { Authorization: `Bearer ${token}` }
    });

    // Register webhook for payment status
    await this.registerPaymentWebhook(response.paymentId);

    return {
      paymentId: response.paymentId,
      status: 'PENDING',
      ussdCode: response.ussdCode, // For user to complete on phone
      expiresAt: response.expiresAt
    };
  }

  // Telebirr: USSD callback handler
  async handleUssdCallback(sessionId: string, input: string): Promise<UssdResponse> {
    return this.ussdGateway.process(sessionId, input);
  }

  // Telebirr: Payment status webhook
  async handleWebhook(payload: WebhookPayload, signature: string): Promise<WebhookResult> {
    if (!this.verifyHmacSignature(payload, signature, this.config.webhookSecret)) {
      return { success: false, error: 'Invalid HMAC signature' };
    }

    const paymentData = payload.data as TelebirrPaymentNotification;
    
    // Update local payment record
    await this.paymentService.updateStatus(paymentData.paymentId, paymentData.status);
    
    // If successful, trigger VAT filing update
    if (paymentData.status === 'COMPLETED') {
      await this.vatService.recordPayment(paymentData.irn, paymentData.amount);
      
      // Publish event
      await this.eventBus.publish({
        type: 'Payment.Completed',
        payload: {
          paymentId: paymentData.paymentId,
          irn: paymentData.irn,
          amount: paymentData.amount,
          payerTin: paymentData.payerTin
        }
      });
    }

    return { success: true };
  }
}
```

### 3. Fayda National ID

```typescript
// packages/integration/src/actors/fayda/FaydaIntegration.ts
@Injectable()
export class FaydaIntegration implements ExternalActorIntegration {
  readonly actorCode = 'FAYDA';
  readonly actorName = 'Fayda National ID Program';
  readonly category = ActorCategory.IDENTITY;
  readonly authMethod = AuthMethod.OIDC;
  readonly protocols = [Protocol.REST, Protocol.GRAPHQL];
  readonly dataFormats = [DataFormat.JSON];

  private oidcClient: OidcClient;

  async initialize(config: ActorConfig): Promise<void> {
    this.oidcClient = new OidcClient({
      issuer: config.issuer,
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      redirectUri: config.redirectUri,
      scopes: ['openid', 'profile', 'kyc', 'biometric:verify']
    });
  }

  // Fayda: Verify citizen identity (KYC)
  async verifyIdentity(faydaId: string, consentToken: string): Promise<KycResult> {
    const token = await this.oidcClient.getAccessToken(consentToken);
    
    const response = await this.client.get(`/api/v1/identity/${faydaId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    return {
      faydaId: response.faydaId,
      fullName: response.fullName,
      dateOfBirth: response.dateOfBirth,
      gender: response.gender,
      address: response.address,
      biometricVerified: response.biometricVerified,
      kycLevel: response.kycLevel, // BASIC, ENHANCED, FULL
      verifiedAt: response.verifiedAt
    };
  }

  // Fayda: Biometric authentication for high-value transactions
  async authenticateBiometric(faydaId: string, biometricSample: BiometricSample): Promise<AuthResult> {
    const token = await this.oidcClient.getClientCredentialsToken(['biometric:verify']);
    
    const response = await this.client.post('/api/v1/biometric/authenticate', {
      faydaId,
      biometricType: biometricSample.type, // FINGERPRINT, IRIS, FACE
      sample: biometricSample.data, // Base64 encoded
      purpose: 'HIGH_VALUE_TRANSACTION'
    }, {
      headers: { Authorization: `Bearer ${token}` }
    });

    return {
      authenticated: response.matchScore > 0.95,
      matchScore: response.matchScore,
      referenceId: response.referenceId
    };
  }

  // Fayda: OIDC authorization code flow for taxpayer portal login
  getAuthorizationUrl(state: string): string {
    return this.oidcClient.getAuthorizationUrl({
      state,
      scope: 'openid profile kyc',
      prompt: 'consent'
    });
  }

  async handleCallback(code: string, state: string): Promise<OidcTokens> {
    return this.oidcClient.exchangeCodeForTokens(code, state);
  }
}
```

### 4. Transport/Logistics Authorities (E-Waybill)

```typescript
// packages/integration/src/actors/transport/TransportIntegration.ts
@Injectable()
export class TransportIntegration implements ExternalActorIntegration {
  readonly actorCode = 'TRANSPORT';
  readonly actorName = 'Transport & Logistics Authorities';
  readonly category = ActorCategory.TRANSPORT;
  readonly authMethod = AuthMethod.MTLS;
  readonly protocols = [Protocol.REST, Protocol.WEBSOCKET];
  readonly dataFormats = [DataFormat.JSON, DataFormat.XML_UBL21];

  // Transport: Generate E-Waybill (UBL 2.1 DespatchAdvice)
  async generateEwaybill(shipment: ShipmentData): Promise<EwaybillResult> {
    const ublDespatchAdvice = this.ublTransformer.createDespatchAdvice({
      despatchAdviceId: `EWB-${shipment.shipmentId}`,
      issueDate: new Date(),
      supplier: {
        tin: shipment.supplierTin,
        name: shipment.supplierName,
        address: shipment.supplierAddress
      },
      customer: {
        tin: shipment.customerTin,
        name: shipment.customerName,
        address: shipment.customerAddress
      },
      delivery: {
        address: shipment.deliveryAddress,
        estimatedDate: shipment.estimatedDeliveryDate,
        carrier: shipment.carrierInfo
      },
      items: shipment.items.map(item => ({
        id: item.id,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        hsCode: item.hsCode, // Harmonized System code for customs
        value: item.value
      })),
      // Ethiopia-specific extensions
      extensions: {
        vehicleNumber: shipment.vehicleNumber,
        driverLicense: shipment.driverLicense,
        route: shipment.route,
        checkpoints: shipment.checkpoints
      }
    });

    const response = await this.client.post('/api/v1/ewaybills', ublDespatchAdvice);
    
    // Generate QR code for checkpoint verification
    const qrCode = await this.qrGenerator.generate({
      ewaybillId: response.ewaybillId,
      checksum: response.checksum
    });

    return {
      ewaybillId: response.ewaybillId,
      qrCodeBase64: qrCode,
      validUntil: response.validUntil,
      checkpoints: response.checkpoints
    };
  }

  // Transport: Checkpoint validation webhook
  async handleWebhook(payload: WebhookPayload, signature: string): Promise<WebhookResult> {
    if (!this.verifySignature(payload, signature)) {
      return { success: false, error: 'Invalid signature' };
    }

    const checkpoint = payload.data as CheckpointEvent;
    
    // Update shipment tracking
    await this.shipmentService.updateCheckpoint(checkpoint.ewaybillId, {
      checkpointId: checkpoint.checkpointId,
      timestamp: checkpoint.timestamp,
      location: checkpoint.location,
      status: checkpoint.status, // PASSED, INSPECTED, DETAINED
      officerId: checkpoint.officerId
    });

    // If detained, notify ERCA and supplier
    if (checkpoint.status === 'DETAINED') {
      await this.notificationService.sendDetentionAlert(checkpoint);
    }

    return { success: true };
  }
}
```

### 5. Public Procurement external-auditor (PPA)

```typescript
// packages/integration/src/actors/ppa/PpaIntegration.ts
@Injectable()
export class PpaIntegration implements ExternalActorIntegration {
  readonly actorCode = 'PPA';
  readonly actorName = 'Public Procurement external-auditor';
  readonly category = ActorCategory.PROCUREMENT;
  readonly authMethod = AuthMethod.MTLS;
  readonly protocols = [Protocol.REST, Protocol.BATCH];
  readonly dataFormats = [DataFormat.JSON, DataFormat.XML_UBL21];

  // PPA: Submit contract award for tax clearance verification
  async submitContractAward(award: ContractAward): Promise<ClearanceResult> {
    // Verify contractor tax compliance
    const taxClearance = await this.taxService.getClearance(award.contractorTin);
    
    if (!taxClearance.valid) {
      return {
        cleared: false,
        reason: 'TAX_NON_COMPLIANT',
        details: taxClearance.issues
      };
    }

    // Submit to PPA
    const response = await this.client.post('/api/v1/contracts/awards', {
      tenderId: award.tenderId,
      contractId: award.contractId,
      contractorTin: award.contractorTin,
      contractValue: award.value,
      currency: 'ETB',
      awardDate: award.awardDate,
      taxClearanceCertificate: taxClearance.certificateId
    });

    return {
      cleared: true,
      ppaReference: response.reference,
      taxClearanceCertificate: taxClearance.certificateId
    };
  }

  // PPA: Batch procurement plan submission (quarterly)
  async submitProcurementPlan(plan: ProcurementPlan): Promise<BatchResult> {
    const ublDocuments = plan.items.map(item => 
      this.ublTransformer.createContractAwardNotice(item)
    );

    return this.batchClient.submit('/api/v1/batch/procurement-plan', ublDocuments);
  }
}
```

---

## Integration Registry & Discovery

```typescript
// packages/integration/src/IntegrationRegistry.ts
@Injectable()
export class IntegrationRegistry {
  private integrations = new Map<string, ExternalActorIntegration>();

  register(integration: ExternalActorIntegration): void {
    this.integrations.set(integration.actorCode, integration);
  }

  get(actorCode: string): ExternalActorIntegration | undefined {
    return this.integrations.get(actorCode);
  }

  getAll(): ExternalActorIntegration[] {
    return Array.from(this.integrations.values());
  }

  getByCategory(category: ActorCategory): ExternalActorIntegration[] {
    return this.getAll().filter(i => i.category === category);
  }

  // Health check all integrations
  async healthCheckAll(): Promise<Map<string, HealthStatus>> {
    const results = new Map<string, HealthStatus>();
    for (const [code, integration] of this.integrations) {
      try {
        results.set(code, await integration.healthCheck());
      } catch (error) {
        results.set(code, { healthy: false, error: error.message });
      }
    }
    return results;
  }
}

// Auto-registration via ModuleApp
@Module({})
export class IntegrationModule {
  constructor(
    private registry: IntegrationRegistry,
    private ecma: EcmaIntegration,
    private telebirr: TelebirrIntegration,
    private fayda: FaydaIntegration,
    private transport: TransportIntegration,
    private ppa: PpaIntegration,
    // ... other integrations
  ) {
    this.registry.register(this.ecma);
    this.registry.register(this.telebirr);
    this.registry.register(this.fayda);
    this.registry.register(this.transport);
    this.registry.register(this.ppa);
    // ... register all
  }
}
```

---

## Configuration Management

```yaml
# config/integrations.yaml
integrations:
  ECMA:
    baseUrl: "https://api.ecma.gov.et"
    certPath: "/certs/ecma-client.pem"
    keyPath: "/certs/ecma-client.key"
    caPath: "/certs/ecma-ca.pem"
    taxonomyPath: "/schemas/ecma-ifrs-taxonomy.xsd"
    timeout: 30000
    retryAttempts: 3
  
  TELEBIRR:
    baseUrl: "https://api.telebirr.et"
    tokenUrl: "https://auth.telebirr.et/oauth/token"
    clientId: "${TELEBIRR_CLIENT_ID}"
    clientSecret: "${TELEBIRR_CLIENT_SECRET}"
    webhookSecret: "${TELEBIRR_WEBHOOK_SECRET}"
    ussdConfig:
      shortCode: "*888#"
      sessionTimeout: 180
    scopes:
      - "payment:initiate"
      - "payment:query"
      - "wallet:balance"
  
  FAYDA:
    issuer: "https://id.fayda.gov.et"
    clientId: "${FAYDA_CLIENT_ID}"
    clientSecret: "${FAYDA_CLIENT_SECRET}"
    redirectUri: "https://portal.ovds.et/auth/fayda/callback"
    scopes:
      - "openid"
      - "profile"
      - "kyc"
      - "biometric:verify"
  
  TRANSPORT:
    baseUrl: "https://api.transport.gov.et"
    certPath: "/certs/transport-client.pem"
    keyPath: "/certs/transport-client.key"
    caPath: "/certs/transport-ca.pem"
  
  PPA:
    baseUrl: "https://api.ppa.gov.et"
    certPath: "/certs/ppa-client.pem"
    keyPath: "/certs/ppa-client.key"
    caPath: "/certs/ppa-ca.pem"
    batchEndpoint: "/api/v1/batch"
```

---

## Error Handling & Retry Patterns

```typescript
// packages/integration/src/adapters/HttpAdapter.ts
export class HttpAdapter {
  async request<T>(config: RequestConfig): Promise<T> {
    const maxRetries = config.retryAttempts ?? 3;
    let lastError: Error;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.client.request(config);
        
        // Handle HTTP error statuses
        if (response.status >= 400) {
          throw new IntegrationError(
            `HTTP ${response.status}: ${response.statusText}`,
            response.status,
            response.data
          );
        }
        
        return response.data;
      } catch (error) {
        lastError = error;
        
        // Don't retry on client errors (4xx)
        if (error instanceof IntegrationError && error.statusCode >= 400 && error.statusCode < 500) {
          throw error;
        }
        
        // Exponential backoff with jitter
        if (attempt < maxRetries) {
          const delay = Math.min(1000 * Math.pow(2, attempt) + Math.random() * 1000, 30000);
          await this.sleep(delay);
        }
      }
    }
    
    throw new IntegrationError(
      `Max retries exceeded: ${lastError.message}`,
      503,
      { originalError: lastError.message }
    );
  }
}
```

---

## Testing External Integrations

```typescript
// test/integration/ecma.integration.spec.ts
describe('EcmaIntegration', () => {
  let integration: EcmaIntegration;
  let mockHttp: MockHttpClient;
  let mockXbrl: MockXbrlValidator;

  beforeEach(() => {
    mockHttp = new MockHttpClient();
    mockXbrl = new MockXbrlValidator();
    integration = new EcmaIntegration(mockHttp, mockXbrl);
  });

  it('should submit financial statements with valid XBRL', async () => {
    const statements = createMockIFRSStatements();
    mockXbrl.validate.mockResolvedValue({ valid: true });
    mockHttp.post.mockResolvedValue({ filingId: 'ECMA-2026-001' });

    const result = await integration.submitFinancialStatements(
      'ET-12345678-9',
      statements,
      { start: '2026-01-01', end: '2026-12-31' }
    );

    expect(result.filingId).toBe('ECMA-2026-001');
    expect(mockHttp.post).toHaveBeenCalledWith(
      '/api/v1/filings/financial-statements',
      expect.objectContaining({
        entityTin: 'ET-12345678-9',
        framework: 'IFRS'
      })
    );
  });

  it('should reject invalid XBRL', async () => {
    mockXbrl.validate.mockResolvedValue({ 
      valid: false, 
      errors: ['Missing context for Revenue'] 
    });

    await expect(integration.submitFinancialStatements(
      'ET-12345678-9',
      createMockIFRSStatements(),
      { start: '2026-01-01', end: '2026-12-31' }
    )).rejects.toThrow(ComplianceError);
  });
});
```

---

## Related Skills

- `ovds-core-identifiers` — TIN/Fayda ID used across all integrations
- `ovds-reporting-standards` — IFRS/IPSAS/UBL 2.1/ISO 20022 data formats
- `ovds-api-spec` — API contracts for each actor
- `ovds-nestjs-backend` — NestJS module structure for integrations
- `ovds-nginx-mtls` — mTLS configuration for secure actor communication
- `ovds-docker-cicd` — Containerized deployment of integration services