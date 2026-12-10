/**
 * @file ovds-vat.module.ts
 * @module OvdsVatModule
 *
 * NestJS module that wires the entire VAT Declaration subsystem.
 *
 * Provides as injectable tokens:
 *  VAT_MODULE_REGISTRY  → VatModuleRegistry singleton
 *  VAT_REPORT_ENGINE    → VatReportEngine singleton (with built-in JSON + CSV renderers)
 *
 * Import this module into OvdsFacadeModule (or AppModule directly):
 *
 *   @Module({ imports: [ OvdsVatModule, … ] })
 *   export class OvdsFacadeModule {}
 */

import { Module }          from '@nestjs/common';
import {
  VatMirrorMatchService,
  TinActivityService,
} from '@ovds/accounting';
import { getVatModuleRegistry }  from '@ovds/core/vat';
import { getVatReportEngine }    from '@ovds/core/vat/report';

import { CommonModule }    from '../../common/common.module';
import { PrismaService } from '../../common/prisma.service';
import { CoreModule }      from '../../core/core.module';

import { VatModuleGuard }           from './guards/vat-module.guard';
import { VatDeclarationController } from './vat-declaration.controller';
import {
  VatDeclarationOrchestrator,
  VAT_MODULE_REGISTRY,
  VAT_REPORT_ENGINE,
} from './vat-declaration.orchestrator';
import { VatFilingService }         from './vat-filing.service';

// Accounting compliance services come from a library package whose
// PrismaService type is the @ovds/database stub. The concrete NestJS-injectable
// PrismaService lives in apps/backend/src/common/prisma.service.ts, so these
// providers are constructed via factories that receive the backend client.


@Module({
  imports: [CommonModule, CoreModule],

  controllers: [VatDeclarationController],

  providers: [
    // ── Singleton registry — one per process ──────────────────────────────
    {
      provide:  VAT_MODULE_REGISTRY,
      useValue: getVatModuleRegistry(),
    },

    // ── Singleton report engine — one per process ─────────────────────────
    {
      provide:  VAT_REPORT_ENGINE,
      useValue: getVatReportEngine(),
    },

    // ── Orchestrator — the single NestJS service consumers inject ─────────
    VatDeclarationOrchestrator,

    // ── Filing persistence ────────────────────────────────────────────────
    VatFilingService,

    // ── Fraud/anomaly compliance (FAMS+OVDS Framework §3) ──────────────────
    // RULE-01: input/output VAT mirror match — gates submitFiling().
    // RULE-04: TIN activity baseline + spike detection.
    // Built via factory: the library's PrismaService type is a stub; the
    // backend's concrete PrismaService instance is passed in directly.
    {
      provide: VatMirrorMatchService,
      useFactory: (prisma: PrismaService) =>
        new VatMirrorMatchService(prisma as any),
      inject: [PrismaService],
    },
    {
      provide: TinActivityService,
      useFactory: (prisma: PrismaService) =>
        new TinActivityService(prisma as any),
      inject: [PrismaService],
    },

    // ── Guards ────────────────────────────────────────────────────────────
    VatModuleGuard,
  ],

  exports: [
    VatDeclarationOrchestrator,
    VatFilingService,
    VatModuleGuard,
    VAT_MODULE_REGISTRY,
    VAT_REPORT_ENGINE,
  ],
})
export class OvdsVatModule {}
