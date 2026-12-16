import { SectorModuleApp, SectorId } from '@ovds/core';
import { SectorRuleRegistry } from '@ovds/core';
import { Module } from '@nestjs/common';
import { BOMController } from '../controllers/bom.controller';
import { WorkCenterController } from '../controllers/work-center.controller';
import { WorkOrderController } from '../controllers/work-order.controller';
import { ProductionRunController } from '../controllers/production-run.controller';
import { CostRollupController } from '../controllers/cost-rollup.controller';
import { BOMService } from '../services/bom.service';
import { WorkCenterService } from '../services/work-center.service';
import { WorkOrderService } from '../services/work-order.service';
import { ProductionRunService } from '../services/production-run.service';
import { CostRollupService } from '../services/cost-rollup.service';

@Module({
  controllers: [
    BOMController,
    WorkCenterController,
    WorkOrderController,
    ProductionRunController,
    CostRollupController,
  ],
  providers: [
    BOMService,
    WorkCenterService,
    WorkOrderService,
    ProductionRunService,
    CostRollupService,
  ],
  exports: [
    BOMService,
    WorkCenterService,
    WorkOrderService,
    ProductionRunService,
    CostRollupService,
  ],
})
export class ManufacturingSectorModule extends SectorModuleApp {
  constructor() {
    super({
      name: 'sector-manufacturing',
      displayName: 'Manufacturing & Factory',
      description: 'Cost accounting with BOM explosion, work orders, production runs, and variance analysis.',
      category: 'sector',
      icon: 'Factory',
      sector: 'manufacturing' as SectorId,
      primaryFramework: 'IFRS',
      dependsOn: ['items', 'settings', 'ledger', 'purchases'],
      compliancePacks: ['ifrs-full', 'ubl21-einvoice'],
      installType: 'app',
      chartOfAccountsSeed: [
        { code: '1410', name: 'Raw Materials Inventory', type: 'ASSET', systemCode: 'RAW_MATERIALS', isSystem: true },
        { code: '1420', name: 'Work in Process Inventory', type: 'ASSET', systemCode: 'WIP_INVENTORY', isSystem: true },
        { code: '1430', name: 'Finished Goods Inventory', type: 'ASSET', systemCode: 'FINISHED_GOODS', isSystem: true },
        { code: '5100', name: 'Direct Materials', type: 'EXPENSE', systemCode: 'DIRECT_MATERIALS', isSystem: true },
        { code: '5110', name: 'Direct Labor', type: 'EXPENSE', systemCode: 'DIRECT_LABOR', isSystem: true },
        { code: '5120', name: 'Manufacturing Overhead', type: 'EXPENSE', systemCode: 'MFG_OVERHEAD', isSystem: true },
        { code: '5130', name: 'Material Variance', type: 'EXPENSE', systemCode: 'MAT_VARIANCE', isSystem: true },
        { code: '5140', name: 'Labor Variance', type: 'EXPENSE', systemCode: 'LAB_VARIANCE', isSystem: true },
        { code: '5150', name: 'Overhead Variance', type: 'EXPENSE', systemCode: 'OH_VARIANCE', isSystem: true },
      ],
      postingRules: [
        {
          on: 'PRODUCTION_ISSUE_MATERIALS',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'WIP_INVENTORY', debit: ctx.amount, credit: '0', description: 'Materials issued to production' },
              { systemCode: 'RAW_MATERIALS', debit: '0', credit: ctx.amount, description: 'Materials issued to production' },
            ];
          },
        },
        {
          on: 'PRODUCTION_RECORD_LABOR',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'WIP_INVENTORY', debit: ctx.amount, credit: '0', description: 'Direct labor applied' },
              { systemCode: 'DIRECT_LABOR', debit: '0', credit: ctx.amount, description: 'Direct labor applied' },
            ];
          },
        },
        {
          on: 'PRODUCTION_ALLOCATE_OVERHEAD',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'WIP_INVENTORY', debit: ctx.amount, credit: '0', description: 'Overhead allocated' },
              { systemCode: 'MFG_OVERHEAD', debit: '0', credit: ctx.amount, description: 'Overhead allocated' },
            ];
          },
        },
        {
          on: 'PRODUCTION_COMPLETE',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'FINISHED_GOODS', debit: ctx.amount, credit: '0', description: 'Production completed' },
              { systemCode: 'WIP_INVENTORY', debit: '0', credit: ctx.amount, description: 'Production completed' },
            ];
          },
        },
        {
          on: 'VARIANCE_MATERIAL',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const sign = ctx.amount.startsWith('-') ? '0' : ctx.amount;
            const absAmount = ctx.amount.startsWith('-') ? ctx.amount.slice(1) : ctx.amount;
            return [
              { systemCode: 'MAT_VARIANCE', debit: sign, credit: sign === '0' ? absAmount : '0', description: 'Material variance' },
              { systemCode: 'WIP_INVENTORY', debit: sign === '0' ? absAmount : '0', credit: sign, description: 'Material variance' },
            ];
          },
        },
        {
          on: 'VARIANCE_LABOR',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const sign = ctx.amount.startsWith('-') ? '0' : ctx.amount;
            const absAmount = ctx.amount.startsWith('-') ? ctx.amount.slice(1) : ctx.amount;
            return [
              { systemCode: 'LAB_VARIANCE', debit: sign, credit: sign === '0' ? absAmount : '0', description: 'Labor variance' },
              { systemCode: 'WIP_INVENTORY', debit: sign === '0' ? absAmount : '0', credit: sign, description: 'Labor variance' },
            ];
          },
        },
        {
          on: 'VARIANCE_OVERHEAD',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const sign = ctx.amount.startsWith('-') ? '0' : ctx.amount;
            const absAmount = ctx.amount.startsWith('-') ? ctx.amount.slice(1) : ctx.amount;
            return [
              { systemCode: 'OH_VARIANCE', debit: sign, credit: sign === '0' ? absAmount : '0', description: 'Overhead variance' },
              { systemCode: 'WIP_INVENTORY', debit: sign === '0' ? absAmount : '0', credit: sign, description: 'Overhead variance' },
            ];
          },
        },
      ],
      statementMapping: [
        { section: 'inventory', label: 'Raw Materials', accountCodes: ['1410'] },
        { section: 'inventory', label: 'Work in Process', accountCodes: ['1420'] },
        { section: 'inventory', label: 'Finished Goods', accountCodes: ['1430'] },
        { section: 'costOfGoodsSold', label: 'Direct Materials', accountCodes: ['5100'] },
        { section: 'costOfGoodsSold', label: 'Direct Labor', accountCodes: ['5110'] },
        { section: 'costOfGoodsSold', label: 'Manufacturing Overhead', accountCodes: ['5120'] },
        { section: 'variances', label: 'Material Variance', accountCodes: ['5130'] },
        { section: 'variances', label: 'Labor Variance', accountCodes: ['5140'] },
        { section: 'variances', label: 'Overhead Variance', accountCodes: ['5150'] },
      ],
      validators: [
        {
          packId: 'ifrs-16',
          name: 'IFRS 16 Lease Accounting',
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

export function createManufacturingSectorModule(): ManufacturingSectorModule {
  return new ManufacturingSectorModule();
}