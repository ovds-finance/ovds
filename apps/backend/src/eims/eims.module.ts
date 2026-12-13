import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { PrismaModule } from '../common/prisma.module';

import { CertificateEncryptionService } from './certificate-encryption.service';
import { EimsCyberAuditService } from './eims-cyber-audit.service';
import { EimsComplianceService } from './eims-compliance.service';
import { EimsCertificateService } from './eims-certificate.service';
import { EimsDataRegistryService } from './eims-data-registry.service';
import { EimsController } from './eims.controller';
import { EimsService } from './eims.service';
import {
  AfroMessageClient,
  DocumentTokenService,
  EimsPublicController,
  NotificationService,
} from './notification';

/**
 * EIMS (MoR Electronic Invoice Management System) integration module.
 *
 * Provides the backend proxy the OVDS frontend calls at /eims/* — it forwards
 * invoice/receipt submissions to the MoR core API (see MorEimsClient), applies
 * RBAC at the controller boundary, and persists every attempt in the database
 * so submissions are auditable and idempotent (invoiceId is unique per
 * registration; bulk jobs are keyed by the MoR conversationId).
 *
 * EimsDataRegistryService — centralized data-mapping registry exposing:
 *   • OVDS ↔ MoR field registry (GET /eims/registry)
 *   • Invoice summary compiler (compileSummaryReport)
 *   • Ethiopian tax-law compliance pre-flight (runCompliancePreFlight)
 *   • MoR receipt cryptographic verification hook (verifyMorReceipt)
 *
 * The notification sub-module (SMS via AfroMessage, email via the OVDS
 * mail server, tokenized customer PDF downloads) is wired here so fiscal
 * events trigger customer notifications without the caller doing anything.
 */
@Module({
  imports: [ConfigModule, PrismaModule],
  controllers: [EimsController, EimsPublicController],
  providers: [
    EimsService,
    EimsCertificateService,
    CertificateEncryptionService,
    EimsDataRegistryService,
    EimsCyberAuditService,
    EimsComplianceService,
    NotificationService,
    AfroMessageClient,
    DocumentTokenService,
  ],
  exports: [EimsService, EimsDataRegistryService, EimsCyberAuditService, EimsComplianceService, NotificationService],
})
export class EimsModule {}
