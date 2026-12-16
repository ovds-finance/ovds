import { SectorModuleApp, SectorId } from '@ovds/core';
import { SectorRuleRegistry } from '@ovds/core';
import { Module } from '@nestjs/common';
import Decimal from 'decimal.js';
import { PriceListController } from '../controllers/price-list.controller';
import { PosTerminalController } from '../controllers/pos-terminal.controller';
import { PosShiftController } from '../controllers/pos-shift.controller';
import { CommercialInvoiceController } from '../controllers/commercial-invoice.controller';
import { ConsignmentController } from '../controllers/consignment.controller';
import { PromotionController } from '../controllers/promotion.controller';
import { PriceListService } from '../services/price-list.service';
import { PosTerminalService } from '../services/pos-terminal.service';
import { PosShiftService } from '../services/pos-shift.service';
import { CommercialInvoiceService } from '../services/commercial-invoice.service';
import { ConsignmentService } from '../services/consignment.service';
import { PromotionService } from '../services/promotion.service';

@Module({
  controllers: [
    PriceListController,
    PosTerminalController,
    PosShiftController,
    CommercialInvoiceController,
    ConsignmentController,
    PromotionController,
  ],
  providers: [
    PriceListService,
    PosTerminalService,
    PosShiftService,
    CommercialInvoiceService,
    ConsignmentService,
    PromotionService,
  ],
  exports: [
    PriceListService,
    PosTerminalService,
    PosShiftService,
    CommercialInvoiceService,
    ConsignmentService,
    PromotionService,
  ],
})
export class CommercialSectorModule extends SectorModuleApp {
  constructor() {
    super({
      name: 'sector-commercial',
      displayName: 'Commercial & Retail',
      description: 'POS, inventory, pricing, promotions, and consignment management.',
      category: 'sector',
      icon: 'ShoppingCart',
      sector: 'commercial' as SectorId,
      primaryFramework: 'IFRS_FOR_SMES',
      dependsOn: ['items', 'settings', 'ledger', 'sales', 'purchases'],
      compliancePacks: ['ifrs-smes', 'mor-vat-etax', 'ubl21-einvoice'],
      installType: 'app',
      chartOfAccountsSeed: [
        { code: '1400', name: 'Merchandise Inventory', type: 'ASSET', systemCode: 'INVENTORY', isSystem: true },
        { code: '1460', name: 'Consignment Inventory', type: 'ASSET', systemCode: 'CONSIGNMENT_INVENTORY', isSystem: true },
        { code: '1470', name: 'POS Float Cash', type: 'ASSET', systemCode: 'POS_FLOAT_CASH', isSystem: true },
        { code: '2170', name: 'Customer Deposits', type: 'LIABILITY', systemCode: 'CUSTOMER_DEPOSITS', isSystem: true },
        { code: '2175', name: 'Consignment Payable', type: 'LIABILITY', systemCode: 'CONSIGNMENT_PAYABLE', isSystem: true },
        { code: '4300', name: 'Retail Sales Revenue', type: 'INCOME', systemCode: 'RETAIL_SALES', isSystem: true },
        { code: '4310', name: 'Consignment Commission', type: 'INCOME', systemCode: 'CONSIGNMENT_COMMISSION', isSystem: true },
        { code: '5300', name: 'Cost of Goods Sold', type: 'EXPENSE', systemCode: 'COGS', isSystem: true },
      ],
      postingRules: [
        {
          on: 'POS_SALE',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const cogsAmount = ctx.dimensions?.cogsAmount || '0';
            return [
              { systemCode: 'POS_FLOAT_CASH', debit: ctx.amount, credit: '0', description: 'POS sale' },
              { systemCode: 'RETAIL_SALES', debit: '0', credit: ctx.amount, description: 'POS sale' },
              { systemCode: 'COGS', debit: cogsAmount, credit: '0', description: 'COGS on sale' },
              { systemCode: 'INVENTORY', debit: '0', credit: cogsAmount, description: 'COGS on sale' },
            ];
          },
        },
        {
          on: 'CONSIGNMENT_RECEIPT',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'CONSIGNMENT_INVENTORY', debit: ctx.amount, credit: '0', description: 'Consignment goods received' },
              { systemCode: 'CONSIGNMENT_PAYABLE', debit: '0', credit: ctx.amount, description: 'Consignment goods received' },
            ];
          },
        },
        {
          on: 'CONSIGNMENT_SALE',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const commissionRate = ctx.dimensions?.commissionRate || '20';
            const cogsAmount = ctx.dimensions?.cogsAmount || '0';
            const commission = new Decimal(ctx.amount).mul(commissionRate).div(100);
            const payable = new Decimal(ctx.amount).minus(commission);
            return [
              { systemCode: 'POS_FLOAT_CASH', debit: ctx.amount, credit: '0', description: 'Consignment sale' },
              { systemCode: 'CONSIGNMENT_COMMISSION', debit: '0', credit: commission.toFixed(2), description: `Commission ${commissionRate}%` },
              { systemCode: 'CONSIGNMENT_PAYABLE', debit: '0', credit: payable.toFixed(2), description: 'Consignment sale' },
              { systemCode: 'CONSIGNMENT_INVENTORY', debit: '0', credit: cogsAmount, description: 'Consignment COGS' },
            ];
          },
        },
      ],
      statementMapping: [
        { section: 'assets', label: 'Consignment Inventory', accountCodes: ['1460'] },
        { section: 'assets', label: 'POS Float Cash', accountCodes: ['1470'] },
        { section: 'liabilities', label: 'Customer Deposits', accountCodes: ['2170'] },
        { section: 'revenue', label: 'Retail Sales', accountCodes: ['4300'] },
        { section: 'revenue', label: 'Consignment Commission', accountCodes: ['4310'] },
        { section: 'costOfGoodsSold', label: 'COGS', accountCodes: ['5300'] },
      ],
      validators: [
        {
          packId: 'vat-compliance',
          name: 'VAT Compliance',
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

export function createCommercialSectorModule(): CommercialSectorModule {
  return new CommercialSectorModule();
}