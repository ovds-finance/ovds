import { SectorModuleApp, SectorId } from '@ovds/core';
import { SectorRuleRegistry } from '@ovds/core';
import { Module } from '@nestjs/common';
import Decimal from 'decimal.js';
import { ConstructionContractController } from '../controllers/construction-contract.controller';
import { BoqController } from '../controllers/boq.controller';
import { SubcontractController } from '../controllers/subcontract.controller';
import { SiteTimesheetController } from '../controllers/site-timesheet.controller';
import { ConstructionContractService } from '../services/construction-contract.service';
import { BoqService } from '../services/boq.service';
import { SubcontractService } from '../services/subcontract.service';
import { SiteTimesheetService } from '../services/site-timesheet.service';

@Module({
  controllers: [
    ConstructionContractController,
    BoqController,
    SubcontractController,
    SiteTimesheetController,
  ],
  providers: [
    ConstructionContractService,
    BoqService,
    SubcontractService,
    SiteTimesheetService,
  ],
  exports: [
    ConstructionContractService,
    BoqService,
    SubcontractService,
    SiteTimesheetService,
  ],
})
export class ConstructionSectorModule extends SectorModuleApp {
  constructor() {
    super({
      name: 'sector-construction',
      displayName: 'Construction & Engineering',
      description: 'Project costing with BOQ, subcontract management, retention, and WIP revenue recognition.',
      category: 'sector',
      icon: 'Building',
      sector: 'construction' as SectorId,
      primaryFramework: 'IFRS',
      dependsOn: ['settings', 'items', 'projects', 'sales'],
      compliancePacks: ['ifrs-full', 'ubl21-einvoice'],
      installType: 'app',
      chartOfAccountsSeed: [
        { code: '1010', name: 'Cash', type: 'ASSET', systemCode: 'UNRESTRICTED_CASH', isSystem: true },
        { code: '1440', name: 'Construction WIP', type: 'ASSET', systemCode: 'CONSTRUCTION_WIP', isSystem: true },
        { code: '1450', name: 'Retention Receivable', type: 'ASSET', systemCode: 'RETENTION_RECEIVABLE', isSystem: true },
        { code: '2150', name: 'Retention Payable', type: 'LIABILITY', systemCode: 'RETENTION_PAYABLE', isSystem: true },
        { code: '2160', name: 'Advances from Customers', type: 'LIABILITY', systemCode: 'ADVANCES_CUSTOMERS', isSystem: true },
        { code: '4200', name: 'Construction Revenue', type: 'INCOME', systemCode: 'CONSTRUCTION_REVENUE', isSystem: true },
        { code: '5200', name: 'Construction Costs', type: 'EXPENSE', systemCode: 'CONSTRUCTION_COSTS', isSystem: true },
      ],
      postingRules: [
        {
          on: 'CONTRACT_PROGRESS_BILLING',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const retentionPct = ctx.dimensions?.retentionPct || '10';
            const retention = new Decimal(ctx.amount).mul(retentionPct).div(100);
            const netAmount = new Decimal(ctx.amount).minus(retention);
            return [
              { systemCode: 'RETENTION_RECEIVABLE', debit: retention.toFixed(2), credit: '0', description: `Retention ${retentionPct}%` },
              { systemCode: 'CONSTRUCTION_WIP', debit: netAmount.toFixed(2), credit: '0', description: 'Progress billing' },
              { systemCode: 'CONSTRUCTION_REVENUE', debit: '0', credit: ctx.amount, description: 'Revenue recognized' },
            ];
          },
        },
        {
          on: 'CONTRACT_COST_INCURRED',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'CONSTRUCTION_WIP', debit: ctx.amount, credit: '0', description: 'Contract costs incurred' },
              { systemCode: 'CONSTRUCTION_COSTS', debit: '0', credit: ctx.amount, description: 'Contract costs incurred' },
            ];
          },
        },
        {
          on: 'SUBCONTRACT_COST',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const retentionPct = ctx.dimensions?.retentionPct || '10';
            const retention = new Decimal(ctx.amount).mul(retentionPct).div(100);
            const netAmount = new Decimal(ctx.amount).minus(retention);
            return [
              { systemCode: 'CONSTRUCTION_WIP', debit: netAmount.toFixed(2), credit: '0', description: 'Subcontract work' },
              { systemCode: 'RETENTION_PAYABLE', debit: '0', credit: retention.toFixed(2), description: `Subcontract retention ${retentionPct}%` },
              { systemCode: 'CONSTRUCTION_COSTS', debit: '0', credit: netAmount.toFixed(2), description: 'Subcontract cost' },
            ];
          },
        },
        {
          on: 'RETENTION_RELEASE',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'UNRESTRICTED_CASH', debit: ctx.amount, credit: '0', description: 'Retention released' },
              { systemCode: 'RETENTION_RECEIVABLE', debit: '0', credit: ctx.amount, description: 'Retention released' },
            ];
          },
        },
      ],
      statementMapping: [
        { section: 'assets', label: 'Construction WIP', accountCodes: ['1440'] },
        { section: 'assets', label: 'Retention Receivable', accountCodes: ['1450'] },
        { section: 'liabilities', label: 'Retention Payable', accountCodes: ['2150'] },
        { section: 'liabilities', label: 'Advances from Customers', accountCodes: ['2160'] },
        { section: 'revenue', label: 'Construction Revenue', accountCodes: ['4200'] },
        { section: 'costOfGoodsSold', label: 'Construction Costs', accountCodes: ['5200'] },
      ],
      validators: [
        {
          packId: 'ifrs-15',
          name: 'IFRS 15 Revenue Recognition',
          validate: (ctx) => {
            const errors: string[] = [];
            return errors;
          },
        },
      ],
    });
  }

  async register(): Promise<void> {
    SectorRuleRegistry.autoRegister(this);
    this.markRegistered();
  }

  async boot(): Promise<void> {
    this.markBooted();
  }
}

export function createConstructionSectorModule(): ConstructionSectorModule {
  return new ConstructionSectorModule();
}