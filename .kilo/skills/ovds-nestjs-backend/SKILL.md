---
name: ovds-nestjs-backend
description: NestJS backend implementation for OVDS ecosystem - VAT E-Invoice processing, Disaster Fund workflow, RBAC Role Guards, ModuleApp architecture, CQRS/Event Bus integration, Prisma/PostgreSQL, Kafka/RabbitMQ event streaming. Use when implementing backend services, controllers, guards, interceptors, or modules following OVDS conventions.
---

# OVDS NestJS Backend Implementation

You are implementing the **NestJS backend** for the OVDS ecosystem — following strict architectural patterns for modularity, security, auditability, and compliance with IFRS/IPSAS/ISA standards.

---

## Project Structure

```
apps/backend/src/
├── app.module.ts                 # Root module
├── main.ts                       # Bootstrap with mTLS, Swagger, etc.
├── common/                       # Shared utilities
│   ├── decorators/
│   │   ├── current-user.decorator.ts
│   │   ├── roles.decorator.ts
│   │   ├── permissions.decorator.ts
│   │   ├── modules.decorator.ts
│   │   └── throttle.decorator.ts
│   ├── guards/
│   │   ├── jwt-auth.guard.ts
│   │   ├── roles.guard.ts
│   │   ├── permissions.guard.ts
│   │   ├── module-subscription.guard.ts
│   │   └── rate-limit.guard.ts
│   ├── interceptors/
│   │   ├── audit-log.interceptor.ts
│   │   ├── transform.interceptor.ts
│   │   ├── tax-serialization.interceptor.ts
│   │   └── tenant-context.interceptor.ts
│   ├── filters/
│   │   ├── global-exception.filter.ts
│   │   └── validation-exception.filter.ts
│   ├── pipes/
│   │   ├── zod-validation.pipe.ts
│   │   └── idempotency.pipe.ts
│   └── utils/
│       ├── irn-generator.ts
│       ├── qr-generator.ts
│       ├── signature-service.ts
│       └── date-utils.ts
├── config/                       # Configuration modules
│   ├── database.config.ts
│   ├── kafka.config.ts
│   ├── redis.config.ts
│   ├── jwt.config.ts
│   ├── security.config.ts
│   └── app.config.ts
├── modules/                      # Feature modules (ModuleApps)
│   ├── identity/
│   ├── fiscal/
│   ├── ledger/
│   ├── compliance/
│   ├── reporting/
│   ├── disaster-fund/
│   ├── banking/
│   ├── hr/
│   ├── inventory/
│   ├── sales/
│   ├── purchases/
│   ├── settings/
│   ├── auth/
│   ├── platform/
│   ├── security/
│   ├── maintenance/
│   ├── projects/
│   └── integration/
├── core/                         # Core infrastructure
│   ├── module-registry/
│   ├── event-bus/
│   ├── cqrs/
│   └── module-bootstrap/
└── health/                       # Health checks
    ├── health.module.ts
    └── indicators/
```

---

## ModuleApp Architecture

### Base ModuleApp Class

```typescript
// packages/core/src/ModuleApp.ts
export abstract class ModuleApp {
  abstract readonly name: string;
  abstract readonly installType: 'core' | 'app';
  abstract readonly dependencies: string[];
  abstract readonly permissions: Permission[];
  abstract readonly routes: RouteDefinition[];
  abstract readonly menus: MenuDefinition[];
  
  abstract boot(container: ModuleContainer): Promise<void>;
  abstract shutdown(): Promise<void>;
  
  // Optional lifecycle hooks
  async onModuleEnable?(companyId: string): Promise<void> {}
  async onModuleDisable?(companyId: string): Promise<void> {}
  async onCompanyCreate?(company: Company): Promise<void> {}
  async onCompanyDelete?(companyId: string): Promise<void> {}
}

export interface ModuleContainer {
  prisma: PrismaService;
  eventBus: EventBus;
  commandBus: CommandBus;
  queryBus: QueryBus;
  configService: ConfigService;
  moduleRegistry: ModuleRegistry;
}
```

### Example: Fiscal ModuleApp

```typescript
// packages/modules/fiscal/src/fiscal.module-app.ts
@Injectable()
export class FiscalModuleApp extends ModuleApp {
  readonly name = 'fiscal';
  readonly installType = 'core' as const;
  readonly dependencies = ['auth', 'settings', 'ledger'];
  readonly permissions = [
    Permission.INVOICE_CREATE,
    Permission.INVOICE_READ,
    Permission.INVOICE_APPROVE,
    Permission.VAT_FILE,
    Permission.VAT_READ,
    Permission.WHT_FILE,
    Permission.WHT_READ,
    Permission.TOT_FILE,
    Permission.TOT_READ
  ];
  
  readonly routes = [
    { path: '/fiscal/invoices', method: 'POST', permission: Permission.INVOICE_CREATE },
    { path: '/fiscal/invoices', method: 'GET', permission: Permission.INVOICE_READ },
    { path: '/fiscal/invoices/:irn', method: 'GET', permission: Permission.INVOICE_READ },
    { path: '/fiscal/invoices/:irn/validate', method: 'POST', permission: Permission.INVOICE_VERIFY_IRN },
    { path: '/fiscal/vat/filings', method: 'POST', permission: Permission.VAT_FILE },
    { path: '/fiscal/wht/filings', method: 'POST', permission: Permission.WHT_FILE },
    { path: '/fiscal/tot/filings', method: 'POST', permission: Permission.TOT_FILE },
    { path: '/fiscal/customs/declarations', method: 'POST', permission: Permission.CUSTOMS_DECLARE }
  ];
  
  readonly menus = [
    { label: 'VAT Invoices', path: '/fiscal/invoices', icon: 'file-text', parent: 'tax' },
    { label: 'VAT Filings', path: '/fiscal/vat/filings', icon: 'calendar', parent: 'tax' },
    { label: 'WHT Filings', path: '/fiscal/wht/filings', icon: 'percent', parent: 'tax' },
    { label: 'TOT Filings', path: '/fiscal/tot/filings', icon: 'trending-up', parent: 'tax' },
    { label: 'Customs', path: '/fiscal/customs', icon: 'truck', parent: 'tax' }
  ];

  constructor(
    private fiscalService: FiscalService,
    private eventBus: EventBus
  ) {}

  async boot(container: ModuleContainer): Promise<void> {
    // Register event handlers
    await this.eventBus.subscribe('ovds.invoice.created', 'fiscal-tax-calculation', 
      async (event: InvoiceCreatedEvent) => {
        await this.fiscalService.calculateTax(event.payload);
      }
    );
    
    await this.eventBus.subscribe('ovds.license.issued', 'fiscal-license-effects',
      async (event: LicenseIssuedEvent) => {
        await this.fiscalService.enableTaxRegistration(event.payload.entityTin);
      }
    );
  }

  async shutdown(): Promise<void> {
    // Cleanup
  }
}
```

### Module Registration

```typescript
// apps/backend/src/core/module-registrations.ts
import { createAccountingModule } from '@ovds/modules-accounting';
import { createAuthModule } from '@ovds/modules-auth';
import { createBankingModule } from '@ovds/modules-banking';
import { createCommonModule } from '@ovds/modules-common';
import { createComplianceModule } from '@ovds/modules-compliance';
import { createFiscalModule } from '@ovds/modules-fiscal';
import { createHrModule } from '@ovds/modules-hr';
import { createItemsModule } from '@ovds/modules-items';
import { createLedgerModule } from '@ovds/modules-ledger';
import { createMaintenanceModule } from '@ovds/modules-maintenance';
import { createOvdsModule } from '@ovds/modules-ovds';
import { createPlatformModule } from '@ovds/modules-platform';
import { createProjectsModule } from '@ovds/modules-projects';
import { createPurchasesModule } from '@ovds/modules-purchases';
import { createReportsModule } from '@ovds/modules-reports';
import { createSalesModule } from '@ovds/modules-sales';
import { createSecurityModule } from '@ovds/modules-security';
import { createSettingsModule } from '@ovds/modules-settings';

export const moduleRegistrations = [
  // Core modules (installType: 'core')
  createAccountingModule(),
  createAuthModule(),
  createBankingModule(),
  createCommonModule(),
  createFiscalModule(),
  createItemsModule(),
  createLedgerModule(),
  createPurchasesModule(),
  createReportsModule(),
  createSalesModule(),
  createSettingsModule(),
  
  // App modules (installType: 'app')
  createComplianceModule(),
  createHrModule(),
  createMaintenanceModule(),
  createOvdsModule(),
  createPlatformModule(),
  createProjectsModule(),
  createSecurityModule()
];
```

---

## VAT E-Invoice Implementation

### Controller

```typescript
// apps/backend/src/modules/fiscal/controllers/e-invoice.controller.ts
@Controller('fiscal/invoices')
@UseGuards(JwtAuthGuard, PermissionsGuard, ModuleSubscriptionGuard)
@Modules('fiscal')
export class EInvoiceController {
  constructor(
    private fiscalService: FiscalService,
    private irnService: IrnGenerationService,
    private qrService: QrCodeService,
    private signatureService: DigitalSignatureService,
    private eventBus: EventBus
  ) {}

  @Post()
  @Permissions(Permission.INVOICE_CREATE)
  async createInvoice(
    @Body(ZodValidationPipe(CreateInvoiceRequestSchema)) dto: CreateInvoiceRequest,
    @CurrentUser() user: User,
    @Req() req: Request
  ): Promise<InvoiceResponse> {
    // 1. Validate seller/buyer entities
    const seller = await this.fiscalService.validateEntity(dto.sellerTin);
    const buyer = dto.buyerTin ? await this.fiscalService.validateEntity(dto.buyerTin) : null;
    
    // 2. Check permissions (seller must be current user's company or user has admin role)
    await this.fiscalService.checkInvoicePermission(user, seller.companyId);
    
    // 3. Generate IRN
    const irn = this.irnService.generateIRN({
      sellerTin: dto.sellerTin,
      buyerTin: dto.buyerTin,
      items: dto.items,
      timestamp: new Date()
    });
    
    // 4. Calculate taxes (delegated to tax-engine)
    const taxCalculation = await this.fiscalService.calculateTaxes(dto);
    
    // 5. Create invoice record
    const invoice = await this.fiscalService.createInvoice({
      ...dto,
      irn,
      vatAmount: taxCalculation.vatTotal,
      whtAmount: taxCalculation.whtTotal,
      customsDuty: taxCalculation.customsTotal,
      totalAmount: taxCalculation.grandTotal,
      status: TransactionStatus.SUBMITTED,
      createdBy: user.entityId
    });
    
    // 6. Generate UBL 2.1 XML
    const ublXml = await this.fiscalService.generateUblXml(invoice);
    const ublHash = crypto.createHash('sha256').update(ublXml).digest('hex');
    
    // 7. Digital signature
    const canonical = JSON.stringify({
      irn: invoice.irn,
      ublHash,
      timestamp: invoice.createdAt.toISOString()
    });
    const digitalSignature = await this.signatureService.sign(canonical);
    const certificateThumbprint = await this.signatureService.getThumbprint();
    
    // 8. Generate QR code
    const qrPayload = {
      irn: invoice.irn,
      tin: dto.sellerTin,
      buyerTin: dto.buyerTin,
      timestamp: invoice.createdAt.toISOString(),
      amount: invoice.totalAmount,
      currency: invoice.currency,
      vatAmount: invoice.vatAmount,
      signature: digitalSignature,
      certificateThumbprint
    };
    const qrCodeBase64 = await this.qrService.generate(qrPayload);
    
    // 9. Update invoice with signatures
    await this.fiscalService.updateInvoice(invoice.id, {
      ublXml,
      ublHash,
      digitalSignature,
      certificateThumbprint,
      qrCodeBase64
    });
    
    // 10. Post to ledger (double-entry)
    await this.fiscalService.postToLedger(invoice);
    
    // 11. Publish event
    await this.eventBus.publish({
      type: 'Invoice.Created',
      payload: {
        irn: invoice.irn,
        sellerTin: invoice.sellerTin,
        buyerTin: invoice.buyerTin,
        amount: Number(invoice.totalAmount),
        taxPeriod: invoice.taxPeriod
      },
      timestamp: new Date(),
      correlationId: req.headers['x-request-id'] as string
    });
    
    return {
      success: true,
      data: {
        irn: invoice.irn,
        transactionId: invoice.id,
        status: invoice.status,
        qrCodeBase64,
        digitalSignature,
        certificateThumbprint,
        issuedAt: invoice.createdAt.toISOString(),
        validationUrl: `${config.appUrl}/verify/invoice/${invoice.irn}`
      },
      metadata: createResponseMetadata(req)
    };
  }

  @Get(':irn/validate')
  @Permissions(Permission.INVOICE_VERIFY_IRN)
  async validateInvoice(
    @Param('irn') irn: string,
    @Req() req: Request
  ): Promise<IrnValidationResponse> {
    const result = await this.fiscalService.validateIrn(irn);
    
    return {
      success: true,
      data: result,
      metadata: createResponseMetadata(req)
    };
  }
}
```

### Fiscal Service

```typescript
// apps/backend/src/modules/fiscal/services/fiscal.service.ts
@Injectable()
export class FiscalService {
  constructor(
    private prisma: PrismaService,
    private taxEngine: TaxEngineService,
    private ledger: LedgerEngineService,
    private ublGenerator: UblGeneratorService,
    private eventBus: EventBus
  ) {}

  async createInvoice(data: CreateInvoiceData): Promise<FiscalTransaction> {
    return this.prisma.fiscalTransaction.create({
      data: {
        irn: data.irn,
        transactionType: data.transactionType,
        sellerId: data.sellerId,
        sellerTin: data.sellerTin,
        sellerName: data.sellerName,
        buyerId: data.buyerId,
        buyerTin: data.buyerTin,
        buyerName: data.buyerName,
        subtotal: data.subtotal,
        vatAmount: data.vatAmount,
        whtAmount: data.whtAmount,
        customsDuty: data.customsDuty,
        totalAmount: data.totalAmount,
        currency: data.currency,
        paymentChannel: data.paymentChannel,
        taxPeriod: data.taxPeriod,
        fiscalYear: new Date().getFullYear(),
        status: data.status,
        createdBy: data.createdBy,
        items: {
          create: data.items.map((item, index) => ({
            lineNumber: index + 1,
            itemCode: item.itemCode,
            itemName: item.itemName,
            description: item.description,
            hsCode: item.hsCode,
            quantity: item.quantity,
            unitOfMeasure: item.unitOfMeasure,
            unitPrice: item.unitPrice,
            discountPercent: item.discountPercent,
            discountAmount: item.quantity * item.unitPrice * (item.discountPercent / 100),
            lineSubtotal: item.quantity * item.unitPrice * (1 - item.discountPercent / 100),
            vatRate: item.vatRate,
            vatAmount: item.quantity * item.unitPrice * (1 - item.discountPercent / 100) * (item.vatRate / 100),
            whtRate: item.whtRate,
            whtAmount: item.quantity * item.unitPrice * (1 - item.discountPercent / 100) * (item.whtRate / 100),
            exciseRate: item.exciseRate,
            exciseAmount: item.quantity * item.unitPrice * (1 - item.discountPercent / 100) * (item.exciseRate / 100),
            lineTotal: item.quantity * item.unitPrice * (1 - item.discountPercent / 100) * 
              (1 + item.vatRate / 100 + item.whtRate / 100 + item.exciseRate / 100)
          }))
        }
      },
      include: { items: true }
    });
  }

  async calculateTaxes(dto: CreateInvoiceRequest): Promise<TaxCalculation> {
    return this.taxEngine.calculate({
      transactionType: dto.transactionType,
      items: dto.items.map(item => ({
        code: item.itemCode,
        name: item.itemName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discountPercent: item.discountPercent,
        vatRate: item.vatRate,
        whtRate: item.whtRate,
        exciseRate: item.exciseRate,
        hsCode: item.hsCode
      })),
      sellerTin: dto.sellerTin,
      buyerTin: dto.buyerTin,
      paymentChannel: dto.paymentChannel
    });
  }

  async generateUblXml(invoice: FiscalTransaction): Promise<string> {
    return this.ublGenerator.generateInvoice({
      invoiceNumber: invoice.irn,
      issueDate: invoice.createdAt,
      seller: {
        tin: invoice.sellerTin,
        name: invoice.sellerName,
        address: await this.getEntityAddress(invoice.sellerId)
      },
      buyer: invoice.buyerTin ? {
        tin: invoice.buyerTin,
        name: invoice.buyerName,
        address: await this.getEntityAddress(invoice.buyerId!)
      } : undefined,
      currency: invoice.currency,
      lines: invoice.items.map(item => ({
        id: item.lineNumber,
        name: item.itemName,
        quantity: Number(item.quantity),
        unitCode: item.unitOfMeasure,
        unitPrice: Number(item.unitPrice),
        vatRate: Number(item.vatRate),
        whtRate: Number(item.whtRate),
        exciseRate: Number(item.exciseRate),
        hsCode: item.hsCode
      })),
      taxTotals: {
        vat: Number(invoice.vatAmount),
        wht: Number(invoice.whtAmount),
        customs: Number(invoice.customsDuty)
      },
      legalMonetaryTotal: {
        lineExtensionAmount: Number(invoice.subtotal),
        taxExclusiveAmount: Number(invoice.subtotal),
        taxInclusiveAmount: Number(invoice.totalAmount),
        payableAmount: Number(invoice.totalAmount)
      },
      ethiopiaExtensions: {
        irn: invoice.irn,
        qrCode: '', // Will be filled after QR generation
        digitalSignature: '', // Will be filled after signing
        fiscalDeviceId: config.fiscalDeviceId
      }
    });
  }

  async postToLedger(invoice: FiscalTransaction): Promise<void> {
    const entry = this.ledger.createEntry({
      description: `VAT Invoice ${invoice.irn} - ${invoice.sellerName}`,
      date: invoice.createdAt,
      lines: [
        // Debit: Accounts Receivable / Bank
        {
          accountCode: this.getReceivableAccount(invoice.paymentChannel),
          debit: Number(invoice.totalAmount),
          credit: 0,
          fundType: FundType.GENERAL,
          metadata: { irn: invoice.irn, type: 'RECEIVABLE' }
        },
        // Credit: Revenue
        {
          accountCode: '4000-SALES-REVENUE',
          debit: 0,
          credit: Number(invoice.subtotal),
          fundType: FundType.GENERAL,
          metadata: { irn: invoice.irn, type: 'REVENUE' }
        },
        // Credit: VAT Payable
        ...(invoice.vatAmount > 0 ? [{
          accountCode: '2200-VAT-PAYABLE',
          debit: 0,
          credit: Number(invoice.vatAmount),
          fundType: FundType.GENERAL,
          metadata: { irn: invoice.irn, type: 'VAT' }
        }] : []),
        // Credit: WHT Payable
        ...(invoice.whtAmount > 0 ? [{
          accountCode: '2210-WHT-PAYABLE',
          debit: 0,
          credit: Number(invoice.whtAmount),
          fundType: FundType.GENERAL,
          metadata: { irn: invoice.irn, type: 'WHT' }
        }] : [])
      ],
      metadata: { source: 'FISCAL', irn: invoice.irn }
    });
    
    await this.ledger.post(entry);
  }
}
```

---

## Disaster Fund Implementation

### Controller

```typescript
// apps/backend/src/modules/disaster-fund/controllers/disaster-fund.controller.ts
@Controller('disaster-fund')
@UseGuards(JwtAuthGuard, PermissionsGuard, ModuleSubscriptionGuard)
@Modules('disaster-fund')
export class DisasterFundController {
  constructor(
    private disasterFundService: DisasterFundService,
    private donationService: DonationService,
    private disbursementService: DisbursementService,
    private transparencyService: TransparencyService
  ) {}

  @Post('donations/initiate')
  @Permissions(Permission.DISASTER_DONATE)
  async initiateDonation(
    @Body(ZodValidationPipe(DonationInitiationRequestSchema)) dto: DonationInitiationRequest,
    @CurrentUser() user: User,
    @Req() req: Request
  ): Promise<DonationInitiationResponse> {
    const result = await this.donationService.initiateDonation({
      ...dto,
      donorTin: user.tin || dto.donorTin
    });
    
    return {
      success: true,
      data: result,
      metadata: createResponseMetadata(req)
    };
  }

  @Post('disbursements')
  @Permissions(Permission.DISASTER_DISBURSE_REQUEST)
  async requestDisbursement(
    @Body(ZodValidationPipe(DisbursementRequestSchema)) dto: DisbursementRequest,
    @CurrentUser() user: User,
    @Req() req: Request
  ): Promise<DisbursementResponse> {
    const result = await this.disbursementService.requestDisbursement({
      ...dto,
      requestedBy: user.entityId
    });
    
    return {
      success: true,
      data: result,
      metadata: createResponseMetadata(req)
    };
  }

  @Post('disbursements/:id/approve')
  @Permissions(Permission.DISASTER_DISBURSE_APPROVE)
  @Roles(Role.MOR_OFFICER, Role.ADMIN, Role.SUPERADMIN)
  async approveDisbursement(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Req() req: Request
  ): Promise<DisbursementResponse> {
    const result = await this.disbursementService.approveDisbursement(id, user.entityId);
    
    return {
      success: true,
      data: result,
      metadata: createResponseMetadata(req)
    };
  }

  @Get('dashboard')
  async getDashboard(@Req() req: Request): Promise<DisasterFundDashboardResponse> {
    const data = await this.transparencyService.getPublicDashboard();
    
    return {
      success: true,
      data,
      metadata: createResponseMetadata(req)
    };
  }

  @Get('reports/quarterly')
  @Permissions(Permission.DISASTER_REPORT_READ)
  @Roles(Role.MOR_OFFICER, Role.ADMIN, Role.VERIFIED_AUDITOR, Role.FINANCE)
  async getQuarterlyReport(
    @Query('year', ParseIntPipe) year: number,
    @Query('quarter', ParseIntPipe) quarter: number,
    @Req() req: Request
  ): Promise<TransparencyReportResponse> {
    const report = await this.transparencyService.generateQuarterlyReport(quarter, year);
    
    return {
      success: true,
      data: report,
      metadata: createResponseMetadata(req)
    };
  }
}
```

---

## RBAC Guards Implementation

### JWT Auth Guard

```typescript
// apps/backend/src/common/guards/jwt-auth.guard.ts
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private configService: ConfigService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid Authorization header');
    }
    
    const token = authHeader.substring(7);
    
    try {
      const payload = await this.jwtService.verifyAsync(token, {
        publicKey: this.configService.get('JWT_PUBLIC_KEY'),
        algorithms: ['RS256'],
        audience: 'ovds-api',
        issuer: 'ovds-auth'
      });
      
      // Attach user to request
      request.user = {
        entityId: payload.sub,
        tin: payload.tin,
        faydaId: payload.faydaId,
        roles: payload.roles || [],
        permissions: payload.permissions || [],
        companyId: payload.companyId,
        tenantId: payload.tenantId
      };
      
      return true;
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
```

### Roles Guard

```typescript
// apps/backend/src/common/guards/roles.guard.ts
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>('roles', [
      context.getHandler(),
      context.getClass()
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.roles) {
      throw new ForbiddenException('User roles not found');
    }

    // Super users bypass role checks
    if (SUPER_USER_ROLES.some(r => user.roles.includes(r))) {
      return true;
    }

    const hasRole = user.roles.some((role: Role) => requiredRoles.includes(role));
    
    if (!hasRole) {
      throw new ForbiddenException(
        `Insufficient role. Required: ${requiredRoles.join(', ')}`
      );
    }

    return true;
  }
}
```

### Permissions Guard

```typescript
// apps/backend/src/common/guards/permissions.guard.ts
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private permissionService: PermissionService
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>('permissions', [
      context.getHandler(),
      context.getClass()
    ]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.permissions) {
      throw new ForbiddenException('User permissions not found');
    }

    // Super users bypass permission checks
    if (SUPER_USER_ROLES.some(r => user.roles.includes(r))) {
      return true;
    }

    const hasPermission = requiredPermissions.every((perm: Permission) =>
      user.permissions.includes(perm)
    );

    if (!hasPermission) {
      throw new ForbiddenException(
        `Insufficient permissions. Required: ${requiredPermissions.join(', ')}`
      );
    }

    return true;
  }
}
```

### Module Subscription Guard

```typescript
// apps/backend/src/common/guards/module-subscription.guard.ts
@Injectable()
export class ModuleSubscriptionGuard implements CanActivate {
  constructor(private moduleRegistry: ModuleRegistry) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredModules = this.reflector.getAllAndOverride<string[]>('modules', [
      context.getHandler(),
      context.getClass()
    ]);

    if (!requiredModules || requiredModules.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const companyId = request.headers['x-company-id'] || request.user?.companyId;

    if (!companyId) {
      throw new BadRequestException('Company context required (x-company-id header)');
    }

    const enabledModules = await this.moduleRegistry.getEnabledModules(companyId);
    const missingModules = requiredModules.filter(m => !enabledModules.includes(m));

    if (missingModules.length > 0) {
      throw new ForbiddenException(
        `Required modules not enabled: ${missingModules.join(', ')}`
      );
    }

    return true;
  }
}
```

---

## Audit Log Interceptor

```typescript
// apps/backend/src/common/interceptors/audit-log.interceptor.ts
@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(
    private prisma: PrismaService,
    private signatureService: DigitalSignatureService
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const startTime = Date.now();

    return next.handle().pipe(
      tap(async (response) => {
        // Only audit mutating operations
        const method = request.method;
        if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
          return;
        }

        const duration = Date.now() - startTime;
        const route = request.route?.path || request.url;
        
        await this.createAuditLog({
          actorId: user?.entityId,
          actorTin: user?.tin,
          actorType: user?.roles?.[0] || 'UNKNOWN',
          actorRole: user?.roles?.join(',') || 'UNKNOWN',
          actorIp: request.ip,
          actorUserAgent: request.headers['user-agent'],
          actionType: this.mapMethodToAction(method),
          actionDescription: `${method} ${route}`,
          entityType: this.extractEntityType(route),
          entityId: this.extractEntityId(request),
          oldValue: request.body?.oldValue,
          newValue: response?.data,
          changedFields: Object.keys(request.body || {}),
          correlationId: request.headers['x-request-id'],
          causationId: request.headers['x-causation-id'],
          sessionId: request.headers['x-session-id'],
          requestId: request.headers['x-request-id'],
          riskLevel: this.assessRisk(method, route),
          durationMs: duration
        });
      }),
      catchError(async (error) => {
        // Audit failed requests too
        await this.createAuditLog({
          actorId: user?.entityId,
          actorTin: user?.tin,
          actionType: 'API_CALL',
          actionDescription: `${request.method} ${request.url} - FAILED: ${error.message}`,
          entityType: this.extractEntityType(request.url),
          entityId: this.extractEntityId(request),
          riskLevel: RiskLevel.HIGH,
          durationMs: Date.now() - startTime
        });
        throw error;
      })
    );
  }

  private async createAuditLog(data: Partial<AuditLog>): Promise<void> {
    // Get previous hash for chaining
    const lastLog = await this.prisma.auditLog.findFirst({
      orderBy: { timestamp: 'desc' },
      select: { currentHash: true }
    });
    
    const previousHash = lastLog?.currentHash || '0'.repeat(64);
    
    // Create log payload for signing
    const payload = {
      ...data,
      previousHash,
      timestamp: new Date()
    };
    
    const canonical = JSON.stringify(payload);
    const digitalSignature = await this.signatureService.sign(canonical);
    const certificateThumbprint = await this.signatureService.getThumbprint();
    const currentHash = crypto.createHash('sha256').update(canonical).digest('hex');
    
    await this.prisma.auditLog.create({
      data: {
        ...data,
        previousHash,
        digitalSignature,
        certificateThumbprint,
        currentHash
      } as any
    });
  }
}
```

---

## Main Bootstrap

```typescript
// apps/backend/src/main.ts
async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug', 'verbose'],
    bufferLogs: true
  });

  // Global prefix
  app.setGlobalPrefix('api/v1');

  // CORS
  app.enableCors({
    origin: config.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'Idempotency-Key', 'X-Signature']
  });

  // Global pipes
  app.useGlobalPipes(new ZodValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true
  }));

  // Global filters
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalFilters(new ValidationExceptionFilter());

  // Global interceptors
  app.useGlobalInterceptors(new AuditLogInterceptor());
  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalInterceptors(new TaxSerializationInterceptor());
  app.useGlobalInterceptors(new TenantContextInterceptor());

  // Global guards
  app.useGlobalGuards(app.get(JwtAuthGuard));
  app.useGlobalGuards(app.get(RolesGuard));
  app.useGlobalGuards(app.get(PermissionsGuard));
  app.useGlobalGuards(app.get(RateLimitGuard));

  // Swagger
  if (config.enableSwagger) {
    const config = new DocumentBuilder()
      .setTitle('OVDS API')
      .setVersion('1.0')
      .addBearerAuth()
      .addApiKey({ type: 'apiKey', in: 'header', name: 'Idempotency-Key' }, 'IdempotencyKey')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document);
  }

  // Health checks
  app.use('/health', (req, res) => res.status(200).send('OK'));

  await app.listen(config.port);
  
  // Initialize ModuleRegistry
  const moduleRegistry = app.get(ModuleRegistry);
  await moduleRegistry.bootstrap(moduleRegistrations);
  
  console.log(`🚀 OVDS Backend running on port ${config.port}`);
}

bootstrap();
```

---

## Related Skills

- `ovds-core-identifiers` — IRN generation, digital signatures
- `ovds-reporting-standards` — Tax engine integration (VAT/WHT/TOT)
- `ovds-database-schema` — Prisma models and transactions
- `ovds-rbac` — Guards and permission system
- `ovds-api-spec` — Controller contracts matching OpenAPI spec
- `ovds-system-integration` — Event bus, Kafka, service discovery
- `ovds-disaster-fund` — Disaster fund module implementation
- `ovds-external-integrations` — Webhook handlers for actors
- `ovds-test-suite` — Unit and integration testing
- `ovds-docker-cicd` — Containerization and deployment