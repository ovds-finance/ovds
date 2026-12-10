import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import * as path from 'node:path';
import * as fs from 'node:fs';

// -- Load .env.production when NODE_ENV=production -------------------------
const nodeEnv = process.env.NODE_ENV ?? 'development';
const monoRoot = path.resolve(__dirname, '../../..');
const envFile = path.resolve(monoRoot, `.env.${nodeEnv}`);
const envFileFallback = path.resolve(process.cwd(), `.env.${nodeEnv}`);
const envFilePath = fs.existsSync(envFile) ? envFile : fs.existsSync(envFileFallback) ? envFileFallback : null;
if (envFilePath) {
  const lines = fs.readFileSync(envFilePath, 'utf-8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (key) {
      process.env[key] = val;
    }
  }
}

// -- Parse DB URL safely --
const dbUrl = process.env.PRISMA_DATABASE_URL || 'mysql://root:@127.0.0.1:3306/usc';
const urlMatch = dbUrl.match(/^mysql:\/\/([^:]+):(.+)@([^:/@]+):(\d+)\/([^?#\s"']+)/);
let user = 'root', password = '', host = '127.0.0.1', portStr = '3306', database = 'usc';
if (urlMatch) {
  [, user, password, host, portStr, database] = urlMatch;
  password = decodeURIComponent(password);
}
database = database.replace(/['";\s]+$/, '').trim();

const adapter = new PrismaMariaDb({ 
  host, 
  port: Number(portStr), 
  user, 
  password, 
  database,
  charset: 'utf8mb4',
});
const prisma = new PrismaClient({ 
  adapter,
  log: ['error'],
} as any);

// Sector template data (matching SectorConfigurationService.DEFAULT_SECTOR_TEMPLATES)
const SECTOR_TEMPLATES = [
  {
    key: 'import_export',
    name: 'Import / Export',
    description: 'International trade, customs, logistics, freight forwarding',
    icon: '🌍',
    sortOrder: 1,
    enabledModules: ['core_accounting', 'vat', 'trade', 'inventory', 'banking', 'reports'],
    defaultSettings: { currencyCode: 'USD', multiCurrency: true, defaultIncoterm: 'FOB' },
    requiredFeatures: ['customs_declaration', 'letter_of_credit', 'freight_management'],
    customFields: [
      { key: 'import_license', label: 'Import License No.', type: 'text', required: true },
      { key: 'export_license', label: 'Export License No.', type: 'text', required: true },
      { key: 'customs_broker', label: 'Customs Broker', type: 'text', required: false },
      { key: 'preferred_port', label: 'Preferred Port', type: 'select', options: ['Djibouti', 'Berbera', 'Port Sudan', 'Mombasa'], required: true },
    ],
    navigationConfig: { trade: { priority: 1 }, inventory: { priority: 2 }, banking: { priority: 3 } },
  },
  {
    key: 'retail',
    name: 'Retail / Wholesale',
    description: 'Shops, supermarkets, distributors, POS, inventory management',
    icon: '🛍️',
    sortOrder: 2,
    enabledModules: ['core_accounting', 'vat', 'pos', 'inventory', 'customers', 'reports'],
    defaultSettings: { posEnabled: true, loyaltyEnabled: true, defaultPaymentMethod: 'cash' },
    requiredFeatures: ['pos', 'barcode_scanning', 'loyalty_program'],
    customFields: [
      { key: 'shop_type', label: 'Shop Type', type: 'select', options: ['Supermarket', 'Convenience', 'Specialty', 'Wholesale', 'Online'], required: true },
      { key: 'pos_terminals', label: 'Number of POS Terminals', type: 'number', required: false },
      { key: 'loyalty_program', label: 'Loyalty Program', type: 'boolean', required: false },
    ],
    navigationConfig: { pos: { priority: 1 }, inventory: { priority: 2 }, customers: { priority: 3 } },
  },
  {
    key: 'service_provider',
    name: 'Service Provider',
    description: 'Consulting, professional services, agencies, freelancers',
    icon: '💼',
    sortOrder: 3,
    enabledModules: ['core_accounting', 'vat', 'projects', 'hr', 'reports'],
    defaultSettings: { timeTracking: true, projectBilling: true, defaultBillingMethod: 'hourly' },
    requiredFeatures: ['time_tracking', 'project_management', 'expense_tracking'],
    customFields: [
      { key: 'service_category', label: 'Service Category', type: 'select', options: ['Consulting', 'IT Services', 'Marketing', 'Legal', 'Financial', 'Engineering', 'Design', 'Training', 'Other'], required: true },
      { key: 'billing_method', label: 'Default Billing Method', type: 'select', options: ['Hourly', 'Fixed Price', 'Retainer', 'Milestone'], required: true },
      { key: 'contract_template', label: 'Standard Contract Template', type: 'textarea', required: false },
    ],
    navigationConfig: { projects: { priority: 1 }, hr: { priority: 2 }, reports: { priority: 3 } },
  },
  {
    key: 'manufacturing',
    name: 'Manufacturing',
    description: 'Production, BOM, work orders, costing, quality control',
    icon: '🏭',
    sortOrder: 4,
    enabledModules: ['core_accounting', 'vat', 'manufacturing', 'inventory', 'procurement', 'cost_accounting', 'reports'],
    defaultSettings: { costingMethod: 'standard', trackWorkOrders: true, qualityControl: true },
    requiredFeatures: ['bom_management', 'work_orders', 'production_scheduling', 'cost_accounting'],
    customFields: [
      { key: 'industry_type', label: 'Industry Type', type: 'select', options: ['Food & Beverage', 'Textiles', 'Chemicals', 'Metal Fabrication', 'Electronics', 'Automotive', 'Pharmaceuticals', 'Construction Materials', 'Other'], required: true },
      { key: 'production_capacity', label: 'Daily Production Capacity', type: 'text', required: false },
      { key: 'certifications', label: 'Certifications (ISO, HACCP, etc.)', type: 'textarea', required: false },
    ],
    navigationConfig: { manufacturing: { priority: 1 }, inventory: { priority: 2 }, procurement: { priority: 3 }, cost_accounting: { priority: 4 } },
  },
  {
    key: 'hospitality',
    name: 'Hospitality / Tourism',
    description: 'Hotels, restaurants, travel agencies, event management',
    icon: '🏨',
    sortOrder: 5,
    enabledModules: ['core_accounting', 'vat', 'pos', 'hr', 'inventory', 'projects', 'reports'],
    defaultSettings: { tableManagement: true, roomBooking: true, multiOutlet: true },
    requiredFeatures: ['pos', 'reservation_system', 'inventory_f&B', 'shift_management'],
    customFields: [
      { key: 'venue_type', label: 'Venue Type', type: 'select', options: ['Hotel', 'Restaurant', 'Cafe', 'Resort', 'Travel Agency', 'Event Venue', 'Bar/Nightclub'], required: true },
      { key: 'room_count', label: 'Number of Rooms', type: 'number', required: false },
      { key: 'seat_count', label: 'Seating Capacity', type: 'number', required: false },
      { key: 'star_rating', label: 'Star Rating', type: 'select', options: ['1', '2', '3', '4', '5', 'Unrated'], required: false },
    ],
    navigationConfig: { pos: { priority: 1 }, hr: { priority: 2 }, inventory: { priority: 3 }, projects: { priority: 4 } },
  },
  {
    key: 'construction',
    name: 'Construction / Real Estate',
    description: 'Contractors, developers, property management, engineering',
    icon: '🏗️',
    sortOrder: 6,
    enabledModules: ['core_accounting', 'vat', 'projects', 'procurement', 'hr', 'cost_accounting', 'reports'],
    defaultSettings: { projectCosting: true, subcontractorManagement: true, retentionTracking: true },
    requiredFeatures: ['project_management', 'boq', 'subcontractor_payments', 'retention'],
    customFields: [
      { key: 'construction_class', label: 'Construction Class', type: 'select', options: ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Specialized'], required: true },
      { key: 'license_number', label: 'Contractor License No.', type: 'text', required: true },
      { key: 'specialization', label: 'Specialization', type: 'select', options: ['Building', 'Roads', 'Bridges', 'Water Works', 'Electrical', 'Mechanical', 'General'], required: true },
    ],
    navigationConfig: { projects: { priority: 1 }, procurement: { priority: 2 }, cost_accounting: { priority: 3 }, hr: { priority: 4 } },
  },
  {
    key: 'agriculture',
    name: 'Agriculture / Agribusiness',
    description: 'Farming, livestock, processing, cooperatives, export crops',
    icon: '🌾',
    sortOrder: 7,
    enabledModules: ['core_accounting', 'vat', 'inventory', 'procurement', 'manufacturing', 'reports'],
    defaultSettings: { seasonalTracking: true, cropCycleManagement: true, livestockTracking: true },
    requiredFeatures: ['land_management', 'crop_cycles', 'livestock', 'harvest_tracking'],
    customFields: [
      { key: 'farm_type', label: 'Farm Type', type: 'select', options: ['Crop Production', 'Livestock', 'Mixed Farming', 'Horticulture', 'Aquaculture', 'Poultry', 'Dairy', 'Agro-processing'], required: true },
      { key: 'land_area_hectares', label: 'Land Area (Hectares)', type: 'number', required: true },
      { key: 'certification', label: 'Organic/GlobalGAP Certification', type: 'boolean', required: false },
    ],
    navigationConfig: { inventory: { priority: 1 }, manufacturing: { priority: 2 }, procurement: { priority: 3 }, reports: { priority: 4 } },
  },
  {
    key: 'ngo',
    name: 'NGO / Non-Profit',
    description: 'Non-profits, charities, foundations, donor-funded projects',
    icon: '🤝',
    sortOrder: 8,
    enabledModules: ['core_accounting', 'projects', 'hr', 'reports', 'grants_management'],
    defaultSettings: { fundAccounting: true, donorReporting: true, grantTracking: true, vatExempt: true },
    requiredFeatures: ['fund_accounting', 'donor_management', 'grant_tracking', 'budget_vs_actual'],
    customFields: [
      { key: 'registration_number', label: 'NGO Registration No.', type: 'text', required: true },
      { key: 'focus_area', label: 'Primary Focus Area', type: 'select', options: ['Health', 'Education', 'Environment', 'Human Rights', 'Emergency Relief', 'Development', 'Research', 'Advocacy'], required: true },
      { key: 'donor_count', label: 'Number of Active Donors', type: 'number', required: false },
    ],
    navigationConfig: { projects: { priority: 1 }, reports: { priority: 2 }, hr: { priority: 3 }, grants_management: { priority: 4 } },
  },
  {
    key: 'professional_services',
    name: 'Professional Services',
    description: 'Law firms, accounting firms, audit, tax advisory, architecture',
    icon: '⚖️',
    sortOrder: 9,
    enabledModules: ['core_accounting', 'vat', 'projects', 'hr', 'reports', 'compliance'],
    defaultSettings: { timeTracking: true, retainerBilling: true, complianceCalendar: true },
    requiredFeatures: ['time_tracking', 'client_portal', 'document_management', 'compliance_calendar'],
    customFields: [
      { key: 'profession', label: 'Profession', type: 'select', options: ['Law', 'Accounting & Audit', 'Tax Advisory', 'Architecture', 'Engineering Consulting', 'Management Consulting', 'Medical Practice', 'Other'], required: true },
      { key: 'license_number', label: 'Professional License No.', type: 'text', required: true },
      { key: 'partner_count', label: 'Number of Partners', type: 'number', required: false },
    ],
    navigationConfig: { projects: { priority: 1 }, compliance: { priority: 2 }, hr: { priority: 3 }, reports: { priority: 4 } },
  },
];

// Form schema data (matching DynamicFormEngineService.seedDefaultFormSchemas)
const FORM_SCHEMAS = [
  {
    key: 'vat_return_et',
    name: 'VAT Return (Ethiopia)',
    description: 'Monthly VAT return for Ethiopian taxpayers',
    category: 'TAX_FORM',
    sector: null,
    countryCode: 'ET',
    version: '1.0',
    schemaJson: {
      type: 'object',
      title: 'VAT Return',
      properties: {
        period: { type: 'string', format: 'month', title: 'Tax Period' },
        outputVat: { type: 'number', title: 'Output VAT', minimum: 0 },
        inputVat: { type: 'number', title: 'Input VAT', minimum: 0 },
        netVatPayable: { type: 'number', title: 'Net VAT Payable' },
        totalSales: { type: 'number', title: 'Total Sales', minimum: 0 },
        exemptSales: { type: 'number', title: 'Exempt Sales', minimum: 0 },
        zeroRatedSales: { type: 'number', title: 'Zero-Rated Sales', minimum: 0 },
        adjustments: { type: 'number', title: 'Adjustments' },
      },
      required: ['period', 'outputVat', 'inputVat', 'totalSales'],
    },
    uiSchemaJson: {
      period: { 'ui:widget': 'monthpicker' },
      outputVat: { 'ui:widget': 'currency' },
      inputVat: { 'ui:widget': 'currency' },
      netVatPayable: { 'ui:widget': 'currency', 'ui:readonly': true },
      totalSales: { 'ui:widget': 'currency' },
      exemptSales: { 'ui:widget': 'currency' },
      zeroRatedSales: { 'ui:widget': 'currency' },
      adjustments: { 'ui:widget': 'currency' },
    },
  },
  {
    key: 'schedule_c_declaration',
    name: 'Schedule C - Business Income Tax Declaration',
    description: 'Annual business income tax declaration (Proc. 1395/2025)',
    category: 'TAX_FORM',
    sector: null,
    countryCode: 'ET',
    version: '1.0',
    schemaJson: {
      type: 'object',
      title: 'Schedule C Declaration',
      properties: {
        fiscalYear: { type: 'string', format: 'year', title: 'Fiscal Year' },
        grossRevenue: { type: 'number', title: 'Gross Revenue', minimum: 0 },
        costOfSales: { type: 'number', title: 'Cost of Sales', minimum: 0 },
        grossProfit: { type: 'number', title: 'Gross Profit' },
        operatingExpenses: { type: 'number', title: 'Operating Expenses', minimum: 0 },
        netProfitBeforeTax: { type: 'number', title: 'Net Profit Before Tax' },
        taxableIncome: { type: 'number', title: 'Taxable Income' },
        taxPayable: { type: 'number', title: 'Tax Payable (30%)' },
        withholdingTaxCredits: { type: 'number', title: 'WHT Credits', minimum: 0 },
        advanceTaxPaid: { type: 'number', title: 'Advance Tax Paid', minimum: 0 },
        balancePayable: { type: 'number', title: 'Balance Payable / Refundable' },
      },
      required: ['fiscalYear', 'grossRevenue', 'costOfSales', 'operatingExpenses'],
    },
    uiSchemaJson: {
      fiscalYear: { 'ui:widget': 'yearpicker' },
      grossRevenue: { 'ui:widget': 'currency' },
      costOfSales: { 'ui:widget': 'currency' },
      grossProfit: { 'ui:widget': 'currency', 'ui:readonly': true },
      operatingExpenses: { 'ui:widget': 'currency' },
      netProfitBeforeTax: { 'ui:widget': 'currency', 'ui:readonly': true },
      taxableIncome: { 'ui:widget': 'currency', 'ui:readonly': true },
      taxPayable: { 'ui:widget': 'currency', 'ui:readonly': true },
      withholdingTaxCredits: { 'ui:widget': 'currency' },
      advanceTaxPaid: { 'ui:widget': 'currency' },
      balancePayable: { 'ui:widget': 'currency', 'ui:readonly': true },
    },
  },
  {
    key: 'tot_return',
    name: 'Turnover Tax (TOT) Return',
    description: 'Monthly/Quarterly TOT return for small taxpayers',
    category: 'TAX_FORM',
    sector: null,
    countryCode: 'ET',
    version: '1.0',
    schemaJson: {
      type: 'object',
      title: 'TOT Return',
      properties: {
        period: { type: 'string', format: 'month', title: 'Tax Period' },
        goodsSales: { type: 'number', title: 'Goods Sales', minimum: 0 },
        servicesSales: { type: 'number', title: 'Services Sales', minimum: 0 },
        totalTurnover: { type: 'number', title: 'Total Turnover' },
        goodsTot: { type: 'number', title: 'TOT on Goods (2%)' },
        servicesTot: { type: 'number', title: 'TOT on Services (10%)' },
        totalTotPayable: { type: 'number', title: 'Total TOT Payable' },
      },
      required: ['period', 'goodsSales', 'servicesSales'],
    },
    uiSchemaJson: {
      period: { 'ui:widget': 'monthpicker' },
      goodsSales: { 'ui:widget': 'currency' },
      servicesSales: { 'ui:widget': 'currency' },
      totalTurnover: { 'ui:widget': 'currency', 'ui:readonly': true },
      goodsTot: { 'ui:widget': 'currency', 'ui:readonly': true },
      servicesTot: { 'ui:widget': 'currency', 'ui:readonly': true },
      totalTotPayable: { 'ui:widget': 'currency', 'ui:readonly': true },
    },
  },
  {
    key: 'wht_certificate',
    name: 'Withholding Tax Certificate',
    description: 'WHT certificate for suppliers/contractors',
    category: 'TAX_FORM',
    sector: null,
    countryCode: 'ET',
    version: '1.0',
    schemaJson: {
      type: 'object',
      title: 'WHT Certificate',
      properties: {
        certificateNumber: { type: 'string', title: 'Certificate Number' },
        supplierName: { type: 'string', title: 'Supplier Name' },
        supplierTin: { type: 'string', title: 'Supplier TIN' },
        period: { type: 'string', format: 'month', title: 'Tax Period' },
        grossAmount: { type: 'number', title: 'Gross Amount', minimum: 0 },
        whtRate: { type: 'number', title: 'WHT Rate (%)' },
        whtAmount: { type: 'number', title: 'WHT Amount' },
        netPaid: { type: 'number', title: 'Net Amount Paid' },
      },
      required: ['certificateNumber', 'supplierName', 'supplierTin', 'period', 'grossAmount', 'whtRate'],
    },
    uiSchemaJson: {
      period: { 'ui:widget': 'monthpicker' },
      grossAmount: { 'ui:widget': 'currency' },
      whtAmount: { 'ui:widget': 'currency', 'ui:readonly': true },
      netPaid: { 'ui:widget': 'currency', 'ui:readonly': true },
    },
  },
  {
    key: 'drrf_return',
    name: 'Digital Retail Receipt (DRRF) Filing',
    description: 'DRRF compliance filing for POS transactions',
    category: 'TAX_FORM',
    sector: null,
    countryCode: 'ET',
    version: '1.0',
    schemaJson: {
      type: 'object',
      title: 'DRRF Filing',
      properties: {
        period: { type: 'string', format: 'month', title: 'Tax Period' },
        totalTransactions: { type: 'integer', title: 'Total Transactions', minimum: 0 },
        totalAmount: { type: 'number', title: 'Total Amount', minimum: 0 },
        drrfAmount: { type: 'number', title: 'DRRF Amount (1%)' },
        posDevices: { type: 'integer', title: 'Active POS Devices', minimum: 0 },
      },
      required: ['period', 'totalTransactions', 'totalAmount', 'posDevices'],
    },
    uiSchemaJson: {
      period: { 'ui:widget': 'monthpicker' },
      totalAmount: { 'ui:widget': 'currency' },
      drrfAmount: { 'ui:widget': 'currency', 'ui:readonly': true },
    },
  },
  {
    key: 'vat_input_ledger',
    name: 'VAT Input Ledger',
    description: 'Monthly VAT input tax ledger for credit claims',
    category: 'TAX_FORM',
    sector: null,
    countryCode: 'ET',
    version: '1.0',
    schemaJson: {
      type: 'object',
      title: 'VAT Input Ledger',
      properties: {
        period: { type: 'string', format: 'month', title: 'Tax Period' },
        entries: {
          type: 'array',
          title: 'Input VAT Entries',
          items: {
            type: 'object',
            properties: {
              date: { type: 'string', format: 'date', title: 'Invoice Date' },
              supplierName: { type: 'string', title: 'Supplier Name' },
              supplierTin: { type: 'string', title: 'Supplier TIN' },
              invoiceNumber: { type: 'string', title: 'Invoice Number' },
              invoiceAmount: { type: 'number', title: 'Invoice Amount', minimum: 0 },
              vatAmount: { type: 'number', title: 'VAT Amount', minimum: 0 },
              category: { type: 'string', title: 'Category', enum: ['Goods', 'Services', 'Capital Goods', 'Import'] },
              importDeclarationNo: { type: 'string', title: 'Import Declaration No.' },
            },
            required: ['date', 'supplierName', 'invoiceNumber', 'invoiceAmount', 'vatAmount', 'category'],
          },
        },
        totalInputVat: { type: 'number', title: 'Total Input VAT' },
        claimableInputVat: { type: 'number', title: 'Claimable Input VAT' },
      },
      required: ['period'],
    },
    uiSchemaJson: {
      period: { 'ui:widget': 'monthpicker' },
      totalInputVat: { 'ui:widget': 'currency', 'ui:readonly': true },
      claimableInputVat: { 'ui:widget': 'currency', 'ui:readonly': true },
    },
  },
];

async function seedSectorTemplates() {
  console.log('Seeding sector templates...');
  for (const template of SECTOR_TEMPLATES) {
    await (prisma as any).sectorTemplate.upsert({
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
    console.log(`  ✓ ${template.name} (${template.key})`);
  }
}

async function seedFormSchemas() {
  console.log('Seeding dynamic form schemas...');
  for (const schema of FORM_SCHEMAS) {
    await (prisma as any).dynamicFormSchema.upsert({
      where: { key: schema.key },
      create: {
        key: schema.key,
        name: schema.name,
        description: schema.description,
        category: schema.category,
        sector: schema.sector,
        countryCode: schema.countryCode,
        version: schema.version,
        schemaJson: JSON.stringify(schema.schemaJson),
        uiSchemaJson: JSON.stringify(schema.uiSchemaJson),
        isActive: true,
      },
      update: {
        name: schema.name,
        description: schema.description,
        category: schema.category,
        sector: schema.sector,
        countryCode: schema.countryCode,
        version: schema.version,
        schemaJson: JSON.stringify(schema.schemaJson),
        uiSchemaJson: JSON.stringify(schema.uiSchemaJson),
        isActive: true,
      },
    });
    console.log(`  ✓ ${schema.name} (${schema.key})`);
  }
}

async function main() {
  console.log('Starting sector template and form schema seeding...\n');
  
  try {
    await seedSectorTemplates();
    console.log('');
    await seedFormSchemas();
    console.log('\n✅ All seed data applied successfully!');
  } catch (error) {
    console.error('Seed failed:', error);
    throw error;
  }
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });