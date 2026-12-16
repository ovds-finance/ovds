import { forwardRef, Inject, Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { PrismaService } from '../common/prisma.service';
import { SectorRuleRegistry } from '@ovds/core';

import { ModuleActivationService, ActivateModuleInput } from './module-activation.service';
import { ModuleBootstrapService } from './module-bootstrap.service';

export interface SectorTemplateWithModules {
  id: string;
  key: string;
  name: string;
  description: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  enabledModules: string[];
  defaultSettings: Record<string, unknown>;
  requiredFeatures: string[];
  customFields: Record<string, unknown>;
  navigationConfig: Record<string, unknown>;
}

export interface ApplySectorTemplateInput {
  companyId: string;
  sectorTemplateKey: string;
  activatedBy: string;
}

export interface SectorTemplateSeedData {
  key: string;
  name: string;
  description: string;
  icon: string;
  sortOrder: number;
  enabledModules: string[];
  defaultSettings?: Record<string, Record<string, unknown>>;
  requiredFeatures?: string[];
  customFields?: Record<string, unknown>;
  navigationConfig?: Record<string, unknown>;
}

@Injectable()
export class SectorConfigurationService {
  private readonly DEFAULT_SECTOR_TEMPLATES: SectorTemplateSeedData[] = [
    {
      key: 'import_export',
      name: 'Import/Export',
      description: 'Complete trade compliance with customs, VAT, and documentation management',
      icon: 'Globe',
      sortOrder: 1,
      enabledModules: [
        'sales',
        'purchases',
        'banking',
        'items',
        'double-entry',
        'tax',
        'inventory',
        'trade',
        'compliance',
      ],
      defaultSettings: {
        sales: { defaultCurrency: 'ETB', enableMultiCurrency: true },
        purchases: { enableImportTracking: true },
        tax: { enableVat: true, enableCustomsDuty: true, enableWithholding: true },
        inventory: { trackSerialNumbers: true, enableBatchTracking: true },
        trade: { enableLetterOfCredit: true, enableIncoterms: true },
      },
      requiredFeatures: ['vat', 'customs', 'withholding', 'import_export'],
      customFields: {
        invoice: [
          { key: 'hsCode', label: 'HS Code', type: 'TEXT', required: true },
          { key: 'customsDeclaration', label: 'Customs Declaration No.', type: 'TEXT', required: true },
          { key: 'countryOfOrigin', label: 'Country of Origin', type: 'SELECT', required: true },
        ],
        vendor: [
          { key: 'importLicense', label: 'Import License No.', type: 'TEXT', required: true },
          { key: 'customsBroker', label: 'Customs Broker', type: 'TEXT', required: false },
        ],
      },
      navigationConfig: {
        hideModules: [],
        reorderModules: ['sales', 'purchases', 'trade', 'inventory', 'tax', 'banking', 'items', 'double-entry', 'compliance'],
        customLinks: [
          { label: 'Customs Declarations', path: '/trade/customs', icon: 'FileText', module: 'trade' },
          { label: 'Letters of Credit', path: '/trade/letters-of-credit', icon: 'CreditCard', module: 'trade' },
          { label: 'Import Tracking', path: '/inventory/imports', icon: 'Truck', module: 'inventory' },
        ],
      },
    },
    {
      key: 'retail',
      name: 'Retail',
      description: 'Point of sale, inventory management, and customer loyalty',
      icon: 'Store',
      sortOrder: 2,
      enabledModules: [
        'sales',
        'purchases',
        'banking',
        'items',
        'double-entry',
        'tax',
        'inventory',
        'crm',
      ],
      defaultSettings: {
        sales: { defaultCurrency: 'ETB', enablePos: true, enableCustomerDisplay: true },
        purchases: { enablePurchaseOrders: true },
        tax: { enableVat: true, enableTot: true },
        inventory: { enableStockAlerts: true, enableBarcodeScanning: true },
        crm: { enableLoyaltyProgram: true },
      },
      requiredFeatures: ['vat', 'pos', 'loyalty'],
      customFields: {
        invoice: [
          { key: 'posTerminalId', label: 'POS Terminal', type: 'TEXT', required: false },
          { key: 'cashierId', label: 'Cashier', type: 'TEXT', required: false },
        ],
        customer: [
          { key: 'loyaltyTier', label: 'Loyalty Tier', type: 'SELECT', required: false },
          { key: 'preferredStore', label: 'Preferred Store', type: 'SELECT', required: false },
        ],
      },
      navigationConfig: {
        hideModules: ['trade', 'compliance', 'hr', 'payroll'],
        reorderModules: ['sales', 'items', 'inventory', 'crm', 'purchases', 'banking', 'tax', 'double-entry'],
        customLinks: [
          { label: 'POS Dashboard', path: '/sales/pos', icon: 'Monitor', module: 'sales' },
          { label: 'Stock Alerts', path: '/inventory/alerts', icon: 'AlertTriangle', module: 'inventory' },
          { label: 'Loyalty Program', path: '/crm/loyalty', icon: 'Gift', module: 'crm' },
        ],
      },
    },
    {
      key: 'service_provider',
      name: 'Service Provider',
      description: 'Project-based billing, time tracking, and professional services',
      icon: 'Briefcase',
      sortOrder: 3,
      enabledModules: [
        'sales',
        'purchases',
        'banking',
        'double-entry',
        'tax',
        'hr',
        'payroll',
        'projects',
        'crm',
      ],
      defaultSettings: {
        sales: { defaultCurrency: 'ETB', enableRecurringInvoices: true, enableTimeBasedBilling: true },
        purchases: { enableExpenseClaims: true },
        tax: { enableVat: true, enableWithholding: true },
        hr: { enableTimeTracking: true, enableLeaveManagement: true },
        payroll: { enableProjectCosting: true },
        projects: { enableMilestones: true, enableTimesheets: true },
      },
      requiredFeatures: ['vat', 'withholding', 'project_billing'],
      customFields: {
        invoice: [
          { key: 'projectId', label: 'Project', type: 'SELECT', required: true },
          { key: 'milestoneId', label: 'Milestone', type: 'SELECT', required: false },
          { key: 'billableHours', label: 'Billable Hours', type: 'NUMBER', required: false },
        ],
        employee: [
          { key: 'hourlyRate', label: 'Hourly Rate', type: 'NUMBER', required: true },
          { key: 'skillSet', label: 'Skills', type: 'MULTISELECT', required: false },
        ],
      },
      navigationConfig: {
        hideModules: ['inventory', 'items', 'trade', 'compliance'],
        reorderModules: ['projects', 'sales', 'hr', 'payroll', 'crm', 'purchases', 'banking', 'tax', 'double-entry'],
        customLinks: [
          { label: 'Project Dashboard', path: '/projects', icon: 'FolderOpen', module: 'projects' },
          { label: 'Timesheets', path: '/hr/timesheets', icon: 'Clock', module: 'hr' },
          { label: 'Resource Planning', path: '/projects/resources', icon: 'Users', module: 'projects' },
        ],
      },
    },
    {
      key: 'manufacturing',
      name: 'Manufacturing',
      description: 'Production planning, BOM management, and cost accounting',
      icon: 'Factory',
      sortOrder: 4,
      enabledModules: [
        'sales',
        'purchases',
        'banking',
        'items',
        'double-entry',
        'tax',
        'inventory',
        'projects',
      ],
      defaultSettings: {
        sales: { defaultCurrency: 'ETB', enableSalesOrders: true },
        purchases: { enablePurchaseOrders: true, enableSupplierPortal: true },
        tax: { enableVat: true, enableExcise: true },
        inventory: { enableBom: true, enableWorkOrders: true, enableQualityControl: true, enableLandedCost: true },
        projects: { enableProductionScheduling: true },
      },
      requiredFeatures: ['vat', 'excise', 'bom', 'work_orders'],
      customFields: {
        invoice: [
          { key: 'productionOrderId', label: 'Production Order', type: 'TEXT', required: false },
          { key: 'batchNumber', label: 'Batch Number', type: 'TEXT', required: false },
        ],
        item: [
          { key: 'isManufactured', label: 'Manufactured Item', type: 'TOGGLE', required: true },
          { key: 'bomRevision', label: 'BOM Revision', type: 'TEXT', required: false },
          { key: 'qualitySpec', label: 'Quality Specification', type: 'TEXTAREA', required: false },
        ],
      },
      navigationConfig: {
        hideModules: ['trade', 'compliance', 'hr', 'payroll', 'crm'],
        reorderModules: ['items', 'inventory', 'projects', 'sales', 'purchases', 'banking', 'tax', 'double-entry'],
        customLinks: [
          { label: 'Bill of Materials', path: '/inventory/bom', icon: 'Layers', module: 'inventory' },
          { label: 'Work Orders', path: '/projects/work-orders', icon: 'Hammer', module: 'projects' },
          { label: 'Production Schedule', path: '/projects/schedule', icon: 'Calendar', module: 'projects' },
          { label: 'Quality Control', path: '/inventory/quality', icon: 'CheckCircle', module: 'inventory' },
        ],
      },
    },
    {
      key: 'hospitality',
      name: 'Hospitality',
      description: 'Hotel, restaurant, and venue management with POS integration',
      icon: 'Utensils',
      sortOrder: 5,
      enabledModules: [
        'sales',
        'purchases',
        'banking',
        'items',
        'double-entry',
        'tax',
        'inventory',
        'hr',
        'payroll',
      ],
      defaultSettings: {
        sales: { defaultCurrency: 'ETB', enablePos: true, enableTableManagement: true },
        purchases: { enableRecipeCosting: true },
        tax: { enableVat: true, enableTot: true, enableServiceCharge: true },
        inventory: { enablePerishableTracking: true, enableRecipeManagement: true },
        hr: { enableShiftScheduling: true, enableTipPooling: true },
      },
      requiredFeatures: ['vat', 'pos', 'service_charge'],
      customFields: {
        invoice: [
          { key: 'tableNumber', label: 'Table No.', type: 'TEXT', required: false },
          { key: 'coverCount', label: 'Covers', type: 'NUMBER', required: false },
          { key: 'serviceCharge', label: 'Service Charge %', type: 'NUMBER', required: false },
        ],
        item: [
          { key: 'isPerishable', label: 'Perishable', type: 'TOGGLE', required: true },
          { key: 'shelfLifeDays', label: 'Shelf Life (Days)', type: 'NUMBER', required: false },
          { key: 'recipe', label: 'Recipe', type: 'TEXTAREA', required: false },
        ],
      },
      navigationConfig: {
        hideModules: ['trade', 'compliance', 'projects', 'crm'],
        reorderModules: ['sales', 'items', 'inventory', 'hr', 'payroll', 'purchases', 'banking', 'tax', 'double-entry'],
        customLinks: [
          { label: 'POS Dashboard', path: '/sales/pos', icon: 'Monitor', module: 'sales' },
          { label: 'Table Management', path: '/sales/tables', icon: 'Table', module: 'sales' },
          { label: 'Recipe Costing', path: '/inventory/recipes', icon: 'BookOpen', module: 'inventory' },
          { label: 'Shift Schedule', path: '/hr/shifts', icon: 'Calendar', module: 'hr' },
        ],
      },
    },
    {
      key: 'construction',
      name: 'Construction',
      description: 'Project costing, progress billing, and retention management',
      icon: 'Building',
      sortOrder: 6,
      enabledModules: [
        'sales',
        'purchases',
        'banking',
        'items',
        'double-entry',
        'tax',
        'projects',
        'hr',
        'payroll',
      ],
      defaultSettings: {
        sales: { defaultCurrency: 'ETB', enableProgressBilling: true, enableRetention: true },
        purchases: { enableSubcontractorManagement: true },
        tax: { enableVat: true, enableWithholding: true },
        projects: { enableCostCenters: true, enableVarianceAnalysis: true },
        hr: { enableDailyWages: true },
      },
      requiredFeatures: ['vat', 'withholding', 'progress_billing', 'retention'],
      customFields: {
        invoice: [
          { key: 'projectId', label: 'Project', type: 'SELECT', required: true },
          { key: 'certificateNumber', label: 'Certificate No.', type: 'TEXT', required: false },
          { key: 'retentionPercentage', label: 'Retention %', type: 'NUMBER', required: false },
          { key: 'completionPercentage', label: 'Completion %', type: 'NUMBER', required: false },
        ],
        item: [
          { key: 'isMaterial', label: 'Construction Material', type: 'TOGGLE', required: false },
          { key: 'unitOfMeasure', label: 'Unit of Measure', type: 'SELECT', required: false },
        ],
      },
      navigationConfig: {
        hideModules: ['trade', 'compliance', 'inventory', 'crm'],
        reorderModules: ['projects', 'sales', 'purchases', 'hr', 'payroll', 'items', 'banking', 'tax', 'double-entry'],
        customLinks: [
          { label: 'Project Dashboard', path: '/projects', icon: 'FolderOpen', module: 'projects' },
          { label: 'Progress Certificates', path: '/sales/certificates', icon: 'Award', module: 'sales' },
          { label: 'Retention Register', path: '/sales/retention', icon: 'Shield', module: 'sales' },
          { label: 'Subcontractors', path: '/purchases/subcontractors', icon: 'Users', module: 'purchases' },
        ],
      },
    },
    {
      key: 'agriculture',
      name: 'Agriculture',
      description: 'Farm management, crop tracking, and seasonal accounting',
      icon: 'Tractor',
      sortOrder: 7,
      enabledModules: [
        'sales',
        'purchases',
        'banking',
        'items',
        'double-entry',
        'tax',
        'inventory',
        'projects',
      ],
      defaultSettings: {
        sales: { defaultCurrency: 'ETB', enableSeasonalPricing: true },
        purchases: { enableSeasonalProcurement: true },
        tax: { enableVat: true, enableAgriculturalExemptions: true },
        inventory: { enableCropTracking: true, enableLivestockTracking: true },
        projects: { enableSeasonalPlanning: true },
      },
      requiredFeatures: ['vat', 'agricultural_exemptions'],
      customFields: {
        invoice: [
          { key: 'season', label: 'Season', type: 'SELECT', required: false },
          { key: 'cropType', label: 'Crop Type', type: 'SELECT', required: false },
        ],
        item: [
          { key: 'isCrop', label: 'Crop Product', type: 'TOGGLE', required: false },
          { key: 'harvestDate', label: 'Harvest Date', type: 'DATE', required: false },
          { key: 'grade', label: 'Grade', type: 'SELECT', required: false },
        ],
      },
      navigationConfig: {
        hideModules: ['trade', 'compliance', 'hr', 'payroll', 'crm'],
        reorderModules: ['projects', 'inventory', 'sales', 'items', 'purchases', 'banking', 'tax', 'double-entry'],
        customLinks: [
          { label: 'Crop Calendar', path: '/projects/crops', icon: 'Calendar', module: 'projects' },
          { label: 'Livestock Registry', path: '/inventory/livestock', icon: 'Cow', module: 'inventory' },
          { label: 'Seasonal Reports', path: '/reports/seasonal', icon: 'BarChart', module: 'projects' },
        ],
      },
    },
    {
      key: 'ngo',
      name: 'NGO / Non-Profit',
      description: 'Grant management, fund accounting, and donor reporting',
      icon: 'Heart',
      sortOrder: 8,
      enabledModules: [
        'sales',
        'purchases',
        'banking',
        'double-entry',
        'tax',
        'hr',
        'payroll',
        'projects',
      ],
      defaultSettings: {
        sales: { defaultCurrency: 'ETB', enableGrantBilling: true, enableDonorReporting: true },
        purchases: { enableGrantCompliance: true },
        tax: { enableVat: true, enableWithholding: true, enableTaxExemptions: true },
        projects: { enableFundAccounting: true, enableBudgetVsActual: true },
        hr: { enableVolunteerTracking: true },
      },
      requiredFeatures: ['vat', 'withholding', 'fund_accounting', 'grant_management'],
      customFields: {
        invoice: [
          { key: 'grantId', label: 'Grant Reference', type: 'TEXT', required: true },
          { key: 'donorId', label: 'Donor', type: 'SELECT', required: true },
          { key: 'budgetLine', label: 'Budget Line', type: 'TEXT', required: true },
        ],
        item: [
          { key: 'isGrantFunded', label: 'Grant Funded', type: 'TOGGLE', required: false },
          { key: 'fundCode', label: 'Fund Code', type: 'TEXT', required: false },
        ],
      },
      navigationConfig: {
        hideModules: ['inventory', 'items', 'trade', 'compliance', 'crm'],
        reorderModules: ['projects', 'sales', 'purchases', 'hr', 'payroll', 'banking', 'tax', 'double-entry'],
        customLinks: [
          { label: 'Grant Dashboard', path: '/projects/grants', icon: 'FileText', module: 'projects' },
          { label: 'Donor Reports', path: '/reports/donors', icon: 'Users', module: 'projects' },
          { label: 'Budget vs Actual', path: '/reports/budget', icon: 'BarChart', module: 'projects' },
          { label: 'Volunteer Management', path: '/hr/volunteers', icon: 'UserPlus', module: 'hr' },
        ],
      },
    },
    {
      key: 'professional_services',
      name: 'Professional Services',
      description: 'Legal, accounting, consulting firms with time & expense tracking',
      icon: 'Scale',
      sortOrder: 9,
      enabledModules: [
        'sales',
        'purchases',
        'banking',
        'double-entry',
        'tax',
        'hr',
        'payroll',
        'projects',
        'crm',
      ],
      defaultSettings: {
        sales: { defaultCurrency: 'ETB', enableTimeBilling: true, enableRetainerBilling: true },
        purchases: { enableExpenseReimbursement: true },
        tax: { enableVat: true, enableWithholding: true },
        hr: { enableTimeTracking: true, enableUtilizationTracking: true },
        payroll: { enablePartnerProfitShare: true },
        projects: { enableMatterManagement: true, enableConflictChecking: true },
        crm: { enableReferralTracking: true },
      },
      requiredFeatures: ['vat', 'withholding', 'time_billing', 'retainer_billing'],
      customFields: {
        invoice: [
          { key: 'matterId', label: 'Matter/Case', type: 'SELECT', required: true },
          { key: 'billingType', label: 'Billing Type', type: 'SELECT', required: true },
          { key: 'timekeeperId', label: 'Timekeeper', type: 'SELECT', required: false },
        ],
        employee: [
          { key: 'barNumber', label: 'Bar/License Number', type: 'TEXT', required: false },
          { key: 'practiceArea', label: 'Practice Area', type: 'MULTISELECT', required: false },
          { key: 'isPartner', label: 'Partner', type: 'TOGGLE', required: false },
        ],
      },
      navigationConfig: {
        hideModules: ['inventory', 'items', 'trade', 'compliance'],
        reorderModules: ['projects', 'sales', 'hr', 'payroll', 'crm', 'purchases', 'banking', 'tax', 'double-entry'],
        customLinks: [
          { label: 'Matter Dashboard', path: '/projects/matters', icon: 'FolderOpen', module: 'projects' },
          { label: 'Time Entries', path: '/hr/time-entries', icon: 'Clock', module: 'hr' },
          { label: 'Utilization Report', path: '/reports/utilization', icon: 'TrendingUp', module: 'hr' },
          { label: 'Conflict Check', path: '/projects/conflicts', icon: 'Search', module: 'projects' },
        ],
      },
    },
    // Unified-platform sectors (docs/all skill.md §5) — templates only;
    // posting rules/statement mappings live in the sector plugins (§4).
    {
      key: 'bank',
      name: 'Bank / Financial Institution',
      description: 'Banking operations, IFRS 9 instruments, and ISO 20022 payments on the shared kernel',
      icon: 'Landmark',
      sortOrder: 10,
      enabledModules: ['banking', 'double-entry', 'tax', 'compliance', 'hr', 'payroll'],
      defaultSettings: {
        banking: { defaultCurrency: 'ETB', enableMultiCurrency: true, enableIso20022: true },
        tax: { enableVat: true, enableWithholding: true },
        compliance: { framework: 'IFRS', enableIfs9Ecl: true, reportingCadence: 'quarterly' },
        hr: { enableStaffLoans: true },
      },
      requiredFeatures: ['ifrs', 'iso20022', 'ecl', 'vat'],
      customFields: {
        customer: [
          { key: 'kycTier', label: 'KYC Tier', type: 'SELECT', required: true },
          { key: 'faydaId', label: 'Fayda ID', type: 'TEXT', required: false },
        ],
        loan: [
          { key: 'eclStage', label: 'IFRS 9 Stage', type: 'SELECT', required: true },
          { key: 'collateralRef', label: 'Collateral Ref', type: 'TEXT', required: false },
        ],
      },
      navigationConfig: {
        hideModules: ['trade', 'inventory', 'items', 'crm'],
        reorderModules: ['banking', 'double-entry', 'compliance', 'tax', 'hr', 'payroll'],
        customLinks: [
          { label: 'Treasury & Liquidity', path: '/banking/treasury', icon: 'Landmark', module: 'banking' },
          { label: 'ECL & Provisions', path: '/banking/ecl', icon: 'Shield', module: 'banking' },
          { label: 'Regulatory Returns', path: '/reports/regulatory', icon: 'FileText', module: 'compliance' },
        ],
      },
    },
    {
      key: 'government',
      name: 'Government Agency',
      description: 'IPSAS public-sector accounting, budget execution, and restricted funds',
      icon: 'Building2',
      sortOrder: 11,
      enabledModules: ['double-entry', 'tax', 'compliance', 'banking', 'projects', 'hr', 'payroll'],
      defaultSettings: {
        tax: { enableVat: true, enableWithholding: true },
        compliance: { framework: 'IPSAS', enableBudgetControl: true, enableRestrictedFunds: true },
        projects: { enableBudgetLines: true, enableCommitmentControl: true },
        hr: { enableEstablishmentControl: true },
      },
      requiredFeatures: ['ipsas', 'budget_control', 'restricted_funds', 'vat'],
      customFields: {
        bill: [
          { key: 'budgetLine', label: 'Budget Line', type: 'TEXT', required: true },
          { key: 'commitmentRef', label: 'Commitment Ref', type: 'TEXT', required: true },
        ],
        fund: [
          { key: 'restrictionType', label: 'Restriction Type', type: 'SELECT', required: true },
        ],
      },
      navigationConfig: {
        hideModules: ['trade', 'inventory', 'items', 'crm'],
        reorderModules: ['projects', 'double-entry', 'compliance', 'tax', 'banking', 'hr', 'payroll'],
        customLinks: [
          { label: 'Budget Execution', path: '/projects/budget', icon: 'PieChart', module: 'projects' },
          { label: 'Restricted Funds', path: '/reports/funds', icon: 'Lock', module: 'compliance' },
          { label: 'Procurement', path: '/purchases/procurement', icon: 'ShoppingCart', module: 'projects' },
        ],
      },
    },
    {
      key: 'commercial',
      name: 'Commercial Enterprise',
      description: 'Reference Sector: invoices, bills, recurring billing, and expenses',
      icon: 'Store',
      sortOrder: 12,
      enabledModules: ['sales', 'purchases', 'banking', 'items', 'double-entry', 'tax', 'inventory', 'crm', 'hr', 'payroll', 'projects'],
      defaultSettings: {
        sales: { defaultCurrency: 'ETB', enableRecurringInvoices: true, enableMultiCurrency: true },
        purchases: { enablePurchaseOrders: true },
        tax: { enableVat: true, enableWithholding: true },
        inventory: { enableStockAlerts: true },
        hr: { enableLeaveManagement: true },
      },
      requiredFeatures: ['vat', 'recurring_invoices', 'ifrs_for_smes'],
      customFields: {
        invoice: [
          { key: 'paymentTerms', label: 'Payment Terms', type: 'TEXT', required: false },
        ],
      },
      navigationConfig: {
        hideModules: ['trade', 'compliance'],
        reorderModules: ['sales', 'purchases', 'items', 'inventory', 'banking', 'tax', 'double-entry', 'hr', 'payroll', 'projects', 'crm'],
        customLinks: [
          { label: 'Recurring Invoices', path: '/sales/recurring', icon: 'Repeat', module: 'sales' },
          { label: 'Expenses', path: '/purchases/expenses', icon: 'Receipt', module: 'purchases' },
        ],
      },
    },
  ];

  constructor(
    private readonly prisma: PrismaService,
    private readonly sectorRuleRegistry: SectorRuleRegistry,
    @Inject(forwardRef(() => ModuleActivationService))
    private readonly moduleActivation: any,
    @Inject(forwardRef(() => ModuleBootstrapService))
    private readonly moduleBootstrap: any,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Seed default sector templates into the database.
   * Idempotent - can be run multiple times.
   */
  async seedDefaultSectorTemplates(): Promise<void> {
    for (const template of this.DEFAULT_SECTOR_TEMPLATES) {
      await this.prisma.sectorTemplate.upsert({
        where: { key: template.key },
        create: {
          key: template.key,
          name: template.name,
          description: template.description,
          icon: template.icon,
          sortOrder: template.sortOrder,
          isActive: true,
          enabledModules: JSON.stringify(template.enabledModules),
          defaultSettings: template.defaultSettings ? JSON.stringify(template.defaultSettings) : null,
          requiredFeatures: template.requiredFeatures ? JSON.stringify(template.requiredFeatures) : null,
          customFields: template.customFields ? JSON.stringify(template.customFields) : null,
          navigationConfig: template.navigationConfig ? JSON.stringify(template.navigationConfig) : null,
        },
        update: {
          name: template.name,
          description: template.description,
          icon: template.icon,
          sortOrder: template.sortOrder,
          isActive: true,
          enabledModules: JSON.stringify(template.enabledModules),
          defaultSettings: template.defaultSettings ? JSON.stringify(template.defaultSettings) : null,
          requiredFeatures: template.requiredFeatures ? JSON.stringify(template.requiredFeatures) : null,
          customFields: template.customFields ? JSON.stringify(template.customFields) : null,
          navigationConfig: template.navigationConfig ? JSON.stringify(template.navigationConfig) : null,
        },
      });
    }
  }

  /**
   * Get all active sector templates for registration UI.
   */
  async getActiveSectorTemplates(): Promise<SectorTemplateWithModules[]> {
    const templates = await this.prisma.sectorTemplate.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });

    return templates.map((t) => ({
      id: t.id,
      key: t.key,
      name: t.name,
      description: t.description,
      icon: t.icon,
      sortOrder: t.sortOrder,
      isActive: t.isActive,
      enabledModules: JSON.parse(t.enabledModules),
      defaultSettings: t.defaultSettings ? JSON.parse(t.defaultSettings) : {},
      requiredFeatures: t.requiredFeatures ? JSON.parse(t.requiredFeatures) : [],
      customFields: t.customFields ? JSON.parse(t.customFields) : {},
      navigationConfig: t.navigationConfig ? JSON.parse(t.navigationConfig) : {},
    }));
  }

  /**
   * Get a specific sector template by key.
   */
  async getSectorTemplateByKey(key: string): Promise<SectorTemplateWithModules | null> {
    const template = await this.prisma.sectorTemplate.findUnique({
      where: { key },
    });

    if (!template) {
      return null;
    }

    return {
      id: template.id,
      key: template.key,
      name: template.name,
      description: template.description,
      icon: template.icon,
      sortOrder: template.sortOrder,
      isActive: template.isActive,
      enabledModules: JSON.parse(template.enabledModules),
      defaultSettings: template.defaultSettings ? JSON.parse(template.defaultSettings) : {},
      requiredFeatures: template.requiredFeatures ? JSON.parse(template.requiredFeatures) : [],
      customFields: template.customFields ? JSON.parse(template.customFields) : {},
      navigationConfig: template.navigationConfig ? JSON.parse(template.navigationConfig) : {},
    };
  }

  /**
   * Apply a sector template to a company during registration/onboarding.
   * This enables the modules and applies default settings.
   */
  async applySectorTemplate(input: ApplySectorTemplateInput): Promise<void> {
    const { companyId, sectorTemplateKey, activatedBy } = input;

    const template = await this.getSectorTemplateByKey(sectorTemplateKey);
    if (!template) {
      throw new NotFoundException(`Sector template "${sectorTemplateKey}" not found`);
    }

    if (!template.isActive) {
      throw new BadRequestException(`Sector template "${sectorTemplateKey}" is not active`);
    }

    // Apply sector template modules (enables/disables modules based on template)
    await this.moduleBootstrap.applySectorTemplateModules(companyId, template);

    // Create sector-specific chart of accounts seed entries
    await this.createSectorChartOfAccounts(companyId, sectorTemplateKey);

    // Enable required feature flags
    for (const feature of template.requiredFeatures) {
      await this.prisma.companyFeatureFlag.upsert({
        where: { companyId_flagId: { companyId, flagId: feature } },
        create: { companyId, flagId: feature, isEnabled: true },
        update: { isEnabled: true },
      });
    }

    // Create sector-specific custom fields
    for (const [feature, fields] of Object.entries(template.customFields)) {
      const fieldsArray = fields as Array<{ key: string; label: string; type: string; required?: boolean }>;
      for (const field of fieldsArray) {
        await this.prisma.customField.upsert({
          where: { id: `${companyId}_${feature}_${field.key}` }, // Composite key workaround
          create: {
            companyId,
            feature,
            label: field.label,
            type: field.type as any,
            isRequired: field.required ?? false,
            isActive: true,
            sortOrder: 0,
          },
          update: {
            label: field.label,
            type: field.type as any,
            isRequired: field.required ?? false,
            isActive: true,
          },
        });
      }
    }

    // Update company with sector template reference
    await this.prisma.company.update({
      where: { id: companyId },
      data: { sectorTemplateId: template.id },
    });

    this.eventEmitter.emit('sector.template.applied', {
      companyId,
      sectorTemplateKey,
      activatedBy,
      appliedAt: new Date().toISOString(),
    });
  }

  /**
   * Create sector-specific chart of accounts seed entries for a company.
   * Maps sector template keys to sector plugin keys and creates the accounts.
   */
  private async createSectorChartOfAccounts(companyId: string, sectorTemplateKey: string): Promise<void> {
    // Map sector template keys to sector plugin keys
    const sectorKeyMap: Record<string, string> = {
      'bank': 'bank',
      'government': 'government',
      'commercial': 'commercial',
      'manufacturing': 'manufacturing',
      'construction': 'construction',
      'ngo': 'ngo',
    };

    const sectorKey = sectorKeyMap[sectorTemplateKey];
    if (!sectorKey) {
      // No sector-specific chart of accounts for this template
      return;
    }

    const descriptor = this.sectorRuleRegistry.get(sectorKey);
    if (!descriptor || !descriptor.chartOfAccountsSeed?.length) {
      return;
    }

    // Account model (packages/database/prisma/schema.prisma) has no
    // systemCode/isSystem/currency columns — systemCode lives only in the
    // in-memory sector descriptor used for posting-rule resolution.
    // `category` is required and the unique key is [code, companyId].
    const categoryByType: Record<string, string> = {
      ASSET: 'CURRENT_ASSET',
      LIABILITY: 'CURRENT_LIABILITY',
      EQUITY: 'EQUITY',
      INCOME: 'REVENUE',
      EXPENSE: 'OPERATING_EXPENSE',
    };

    for (const seed of descriptor.chartOfAccountsSeed) {
      await this.prisma.account.upsert({
        where: { code_companyId: { code: seed.code, companyId } },
        create: {
          companyId,
          code: seed.code,
          name: seed.name,
          type: seed.type,
          category: categoryByType[seed.type] ?? 'OTHER_EXPENSE',
          isActive: true,
        },
        update: {
          name: seed.name,
          type: seed.type,
          category: categoryByType[seed.type] ?? 'OTHER_EXPENSE',
          isActive: true,
        },
      });
    }
  }

  /**
   * Get the applied sector template for a company.
   */
  async getCompanySectorTemplate(companyId: string): Promise<SectorTemplateWithModules | null> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { sectorTemplateId: true },
    });

    if (!company?.sectorTemplateId) {
      return null;
    }

    const template = await this.prisma.sectorTemplate.findUnique({
      where: { id: company.sectorTemplateId },
    });

    if (!template) {
      return null;
    }

    return {
      id: template.id,
      key: template.key,
      name: template.name,
      description: template.description,
      icon: template.icon,
      sortOrder: template.sortOrder,
      isActive: template.isActive,
      enabledModules: JSON.parse(template.enabledModules),
      defaultSettings: template.defaultSettings ? JSON.parse(template.defaultSettings) : {},
      requiredFeatures: template.requiredFeatures ? JSON.parse(template.requiredFeatures) : [],
      customFields: template.customFields ? JSON.parse(template.customFields) : {},
      navigationConfig: template.navigationConfig ? JSON.parse(template.navigationConfig) : {},
    };
  }

  /**
   * Change a company's sector template (re-configuration).
   * This disables modules not in the new template and enables new ones.
   */
  async changeSectorTemplate(companyId: string, newSectorTemplateKey: string, changedBy: string): Promise<void> {
    const newTemplate = await this.getSectorTemplateByKey(newSectorTemplateKey);
    if (!newTemplate) {
      throw new NotFoundException(`Sector template "${newSectorTemplateKey}" not found`);
    }

    const currentTemplate = await this.getCompanySectorTemplate(companyId);
    const currentModules = currentTemplate?.enabledModules || [];
    const newModules = newTemplate.enabledModules;

    // Disable modules that are in current but not in new
    const modulesToDisable = currentModules.filter((m) => !newModules.includes(m));
    for (const moduleKey of modulesToDisable) {
      await this.moduleActivation.deactivateModule({ companyId, moduleKey, deactivatedBy: changedBy });
    }

    // Enable modules that are in new but not in current
    const modulesToEnable = newModules.filter((m) => !currentModules.includes(m));
    for (const moduleKey of modulesToEnable) {
      const moduleSettings = (newTemplate.defaultSettings[moduleKey] ?? {}) as Record<string, string>;
      await this.moduleActivation.activateModule({
        companyId,
        moduleKey,
        activatedBy: changedBy,
        settings: moduleSettings,
      });
    }

    // Update feature flags
    const currentFeatures = currentTemplate?.requiredFeatures || [];
    const newFeatures = newTemplate.requiredFeatures;

    // Disable old features
    for (const feature of currentFeatures.filter((f) => !newFeatures.includes(f))) {
      await this.prisma.companyFeatureFlag.updateMany({
        where: { companyId, flagId: feature },
        data: { isEnabled: false },
      });
    }

    // Enable new features
    for (const feature of newFeatures.filter((f) => !currentFeatures.includes(f))) {
      await this.prisma.companyFeatureFlag.upsert({
        where: { companyId_flagId: { companyId, flagId: feature } },
        create: { companyId, flagId: feature, isEnabled: true },
        update: { isEnabled: true },
      });
    }

    // Update company sector template reference
    await this.prisma.company.update({
      where: { id: companyId },
      data: { sectorTemplateId: newTemplate.id },
    });

    this.eventEmitter.emit('sector.template.changed', {
      companyId,
      oldSectorTemplateKey: currentTemplate?.key,
      newSectorTemplateKey,
      changedBy,
      changedAt: new Date().toISOString(),
    });
  }
}