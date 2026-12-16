import { BullModule } from '@nestjs/bullmq';
import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_PIPE, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { BankingModule as PaymentGatewayModule } from '@ovds/banking';
import { LedgerEngineService, PRISMA_CLIENT } from '@ovds/ledger';
import { ZoneIsolationGuard } from '@ovds/shared-domains-infra';

import { AccountingModule } from './accounting/accounting.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuditLogModule } from './audit-log/audit-log.module';
import { AuditorPlatformModule } from './auditor/auditor.module';
import { AuthModule } from './auth/auth.module';
import { ModuleSubscriptionGuard } from './auth/guards/module-subscription.guard';
import { PermissionsGuard } from './auth/guards/permissions.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { BankingModule } from './banking/banking.module';
import { OnPremiseMigrationBootstrapper } from './bootstrap/on-premise-migration.bootstrapper';
import { CommonModule } from './common/common.module';
import { CookieParserMiddleware } from './common/cookie-parser.middleware';
import { CorsService } from './common/cors.service';
import { CsrfProtectionMiddleware } from './common/csrf-protection.middleware';
import { CustomThrottlerGuard } from './common/custom-throttler.guard';
import { DataCleanupService } from './common/data-cleanup.service';
import { StatusCodeAbuseGuard } from './common/guards/status-code-abuse.guard';
import { HttpExceptionFilter } from './common/http-exception.filter';
import { PrismaService } from './common/prisma.service';
import { SanitizeInputMiddleware } from './common/sanitize-input.middleware';
import { SecurityHeadersMiddleware } from './common/security-headers.middleware';
import { TaxSerializationInterceptor } from './common/tax-serialization.interceptor';
import { TenantContextInterceptor } from './common/tenant-context.middleware';
import { TenantSubdomainMiddleware } from './common/tenant-subdomain.middleware';
import { ZodValidationPipe } from './common/zod-validation.pipe';
import { PrecisionValidationFilter } from './common/filters/precision-validation.filter';
import { ComplianceModule } from './compliance/compliance.module';
import { CoreModule } from './core/core.module';
import { CrmModule } from './crm/crm.module';
import { CyberAuditModule } from './cyber-audit/cyber-audit.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { EimsModule } from './eims/eims.module';
import { HrModule } from './hr/hr.module';
import { ItemsModule } from './items/items.module';
import { InstallModule } from './install/install.module';
import { LedgerModule } from './ledger/ledger.module';
import { MonetizationModule } from './monetization/monetization.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrpcModule } from './orpc/orpc.module';
import { OvdsFacadeModule } from './ovds/ovds.module';
import { PlatformModule } from './platform/platform.module';
import { ProjectsModule } from './projects/projects.module';
import { PurchasesModule } from './purchases/purchases.module';
import { SalesModule } from './sales/sales.module';
import { SecurityModule } from './security/security.module';
import { SecurityAssessmentModule } from './security-assessment/security-assessment.module';
import { AccreditationModule } from './settings/accreditation/accreditation.module';
import { SettingsModule } from './settings/settings.module';
import { TaxModule } from './tax/tax.module';
import { TradeModule } from './trade/trade.module';


@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      expandVariables: true,
      envFilePath: ['.env.development', '.env'],
    }),
    ScheduleModule.forRoot(),
    EventEmitterModule.forRoot({ wildcard: false, delimiter: '.' }),
    // BullMQ / Redis — loaded only when REDIS_ENABLED=true
    ...(process.env['REDIS_ENABLED'] === 'true'
      ? [
          BullModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => ({
              connection: {
                host:              configService.get('REDIS_HOST', 'localhost'),
                port:              parseInt(configService.get('REDIS_PORT', '6379'), 10),
                password:          configService.get('REDIS_PASSWORD', '') || undefined,
                lazyConnect:       true,
                enableOfflineQueue: false,
                connectTimeout:    5000,
              },
            }),
          }),
        ]
      : []),
    ThrottlerModule.forRootAsync({
      imports: [],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ([
        {
          ttl: parseInt(configService.get('THROTTLE_TTL_MS', '60000'), 10),
          limit: parseInt(configService.get('THROTTLE_LIMIT', '100'), 10),
        },
      ]),
    }),
    CommonModule,
    CoreModule,
    AuthModule,
    SettingsModule,
    OrpcModule,
    SalesModule,
    PurchasesModule,
    BankingModule,
    ItemsModule,
    HrModule,
    CrmModule,
    // ComplianceModule now owns: ComplianceController, MasterComplianceController,
    // AgmController, GovernanceController — no root-level duplication.
    ComplianceModule,
    SecurityAssessmentModule,
    CyberAuditModule,
    AccreditationModule,
    EimsModule,
    TaxModule,
    AccountingModule,
    OvdsFacadeModule,
    LedgerModule,
    // Canonical  ledger engine — registered directly so it can access the global PRISMA_CLIENT token
    // Payment gateway controller (Telebirr/CBE/Bank Transfer webhooks)
    PaymentGatewayModule,
    ProjectsModule,
    // SecurityModule owns: SecurityController, DeviceControlController, IotController,
    // NodesController, InfrastructureController, HoneypotController
    SecurityModule,
    PlatformModule,
    NotificationsModule,
    MonetizationModule,
    TradeModule,
    AuditLogModule,
    // Auditor Platform — Internal/External Auditor, AABE Supervisor, Fraud Detection
    AuditorPlatformModule,
    // Dashboard controllers + widgets (DashboardController, DashboardWidgetsController)
    DashboardModule,
    // InstallController (POST /install/setup, INSTALL_SECRET-gated first SUPERADMIN)
    InstallModule,
  ],
  // Only controllers that have NO owning feature module belong here.
  // DashboardController and DashboardWidgetsController are owned by DashboardModule.
  // Feature-module controllers (Settings, Tax, Security, SecurityAssessment,
  // CyberAudit, Agm, Governance, Dashboard) must NOT be listed here — doing so
  // causes NestJS to register them twice, creating duplicate route handlers.
  controllers: [
    AppController,
  ],
  providers: [
    AppService,
    CorsService,
    CookieParserMiddleware,
    SecurityHeadersMiddleware,
    SanitizeInputMiddleware,
    TenantSubdomainMiddleware,
    CsrfProtectionMiddleware,
    PermissionsGuard,
    PrismaService,
    DataCleanupService,
    LedgerEngineService,
    {
      provide: PRISMA_CLIENT,
      useExisting: PrismaService,
    },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    // PrecisionValidationFilter handles Zod errors, class-validator array
    // errors and Decimal overflow.  NestJS applies APP_FILTER registrations
    // in reverse order, so this runs BEFORE HttpExceptionFilter — matching
    // the same behaviour as the former useGlobalFilters call in main.ts but
    // now fully within the DI container so it can inject services.
    {
      provide: APP_FILTER,
      useClass: PrecisionValidationFilter,
    },
    {
      provide: APP_PIPE,
      useClass: ZodValidationPipe,
    },
    // Guard execution order (first registered runs first):
    //  1. CustomThrottlerGuard    — hard request-rate cap per IP+route
    //  2. StatusCodeAbuseGuard    — blocks IPs generating 404/403 storms
    //  3. ZoneIsolationGuard      — network-zone enforcement (OVDS/MOR/M2M)
    //  4. PermissionsGuard        — RBAC permission check
    //  5. ModuleSubscriptionGuard — feature-module entitlement check
    //  6. RolesGuard              — role hierarchy enforcement
    {
      provide: APP_GUARD,
      useClass: CustomThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: StatusCodeAbuseGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ZoneIsolationGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ModuleSubscriptionGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TaxSerializationInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TenantContextInterceptor,
    },
    OnPremiseMigrationBootstrapper,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(
        CookieParserMiddleware,
        SecurityHeadersMiddleware,
        SanitizeInputMiddleware,
        TenantSubdomainMiddleware,
        CsrfProtectionMiddleware,
      )
      .forRoutes('*');
  }
}
