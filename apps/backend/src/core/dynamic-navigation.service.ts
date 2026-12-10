import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../common/prisma.service';

import { ModuleActivationService } from './module-activation.service';
import { SectorConfigurationService, SectorTemplateWithModules } from './sector-configuration.service';

export interface NavigationItem {
  key: string;
  label: string;
  icon: string;
  path: string;
  module: string;
  children?: NavigationItem[];
  badge?: string;
  badgeColor?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
  order: number;
  isVisible: boolean;
  requiredPermission?: string;
}

export interface NavigationSection {
  key: string;
  label: string;
  icon: string;
  items: NavigationItem[];
  order: number;
  isCollapsed?: boolean;
}

export interface DynamicNavigationConfig {
  sections: NavigationSection[];
  quickActions: NavigationItem[];
  userMenu: NavigationItem[];
}

// NavTreeDto-compatible types for frontend consumption
export interface NavTreeDto {
  sections: NavSectionDto[];
  groups: NavGroupDto[];
  computedAt: string;
  ttl: number;
}

export interface NavSectionDto {
  key: string;
  label: string;
  i18nKey?: string;
  icon?: string;
  sectionLabel: true;
  colorToken?: string;
}

export interface NavGroupDto {
  key: string;
  label: string;
  i18nKey?: string;
  icon: string;
  permission?: string;
  flat?: boolean;
  to?: string;
  sectionKey?: string;
  items: NavItemDto[];
  priority?: number;
  source?: 'static' | 'dynamic' | 'admin';
}

export interface NavItemDto {
  to: string;
  label: string;
  icon: string;
  i18nKey?: string;
  permission?: string;
  priority?: number;
  isNew?: boolean;
  badge?: number;
  pinnable?: boolean;
  end?: boolean;
  keywords?: string[];
  source?: 'static' | 'dynamic' | 'admin';
}

const MODULE_NAVIGATION_MAP: Record<string, NavigationItem[]> = {
  sales: [
    { key: 'sales.dashboard', label: 'Dashboard', icon: 'Home', path: '/sales', module: 'sales', order: 1, isVisible: true },
    { key: 'sales.invoices', label: 'Invoices', icon: 'FileText', path: '/sales/invoices', module: 'sales', order: 2, isVisible: true },
    { key: 'sales.estimates', label: 'Estimates', icon: 'FilePlus', path: '/sales/estimates', module: 'sales', order: 3, isVisible: true },
    { key: 'sales.customers', label: 'Customers', icon: 'Users', path: '/sales/customers', module: 'sales', order: 4, isVisible: true },
    { key: 'sales.recurring', label: 'Recurring Invoices', icon: 'RotateCcw', path: '/sales/recurring', module: 'sales', order: 5, isVisible: true },
    { key: 'sales.credit-notes', label: 'Credit Notes', icon: 'CreditCard', path: '/sales/credit-notes', module: 'sales', order: 6, isVisible: true },
    { key: 'sales.pos', label: 'POS', icon: 'Monitor', path: '/sales/pos', module: 'sales', order: 7, isVisible: true },
    { key: 'sales.tables', label: 'Table Management', icon: 'Table', path: '/sales/tables', module: 'sales', order: 8, isVisible: true },
    { key: 'sales.certificates', label: 'Progress Certificates', icon: 'Award', path: '/sales/certificates', module: 'sales', order: 9, isVisible: true },
    { key: 'sales.retention', label: 'Retention Register', icon: 'Shield', path: '/sales/retention', module: 'sales', order: 10, isVisible: true },
  ],
  purchases: [
    { key: 'purchases.dashboard', label: 'Dashboard', icon: 'Home', path: '/purchases', module: 'purchases', order: 1, isVisible: true },
    { key: 'purchases.bills', label: 'Bills', icon: 'Receipt', path: '/purchases/bills', module: 'purchases', order: 2, isVisible: true },
    { key: 'purchases.purchase-orders', label: 'Purchase Orders', icon: 'ShoppingCart', path: '/purchases/purchase-orders', module: 'purchases', order: 3, isVisible: true },
    { key: 'purchases.vendors', label: 'Vendors', icon: 'Truck', path: '/purchases/vendors', module: 'purchases', order: 4, isVisible: true },
    { key: 'purchases.expenses', label: 'Expense Claims', icon: 'CreditCard', path: '/purchases/expenses', module: 'purchases', order: 5, isVisible: true },
    { key: 'purchases.procurement', label: 'Procurement', icon: 'Package', path: '/purchases/procurement', module: 'purchases', order: 6, isVisible: true },
    { key: 'purchases.subcontractors', label: 'Subcontractors', icon: 'Users', path: '/purchases/subcontractors', module: 'purchases', order: 7, isVisible: true },
    { key: 'purchases.recipe-costing', label: 'Recipe Costing', icon: 'BookOpen', path: '/purchases/recipe-costing', module: 'purchases', order: 8, isVisible: true },
  ],
  banking: [
    { key: 'banking.dashboard', label: 'Dashboard', icon: 'Home', path: '/banking', module: 'banking', order: 1, isVisible: true },
    { key: 'banking.accounts', label: 'Bank Accounts', icon: 'Landmark', path: '/banking/accounts', module: 'banking', order: 2, isVisible: true },
    { key: 'banking.transactions', label: 'Transactions', icon: 'ArrowLeftRight', path: '/banking/transactions', module: 'banking', order: 3, isVisible: true },
    { key: 'banking.reconciliation', label: 'Reconciliation', icon: 'CheckSquare', path: '/banking/reconciliation', module: 'banking', order: 4, isVisible: true },
    { key: 'banking.feeds', label: 'Bank Feeds', icon: 'Database', path: '/banking/feeds', module: 'banking', order: 5, isVisible: true },
    { key: 'banking.transfers', label: 'Fund Transfers', icon: 'ArrowRightLeft', path: '/banking/transfers', module: 'banking', order: 6, isVisible: true },
    { key: 'banking.payroll-export', label: 'Payroll Export', icon: 'Download', path: '/banking/payroll-export', module: 'banking', order: 7, isVisible: true },
  ],
  items: [
    { key: 'items.dashboard', label: 'Dashboard', icon: 'Home', path: '/items', module: 'items', order: 1, isVisible: true },
    { key: 'items.products', label: 'Products', icon: 'Package', path: '/items/products', module: 'items', order: 2, isVisible: true },
    { key: 'items.services', label: 'Services', icon: 'Briefcase', path: '/items/services', module: 'items', order: 3, isVisible: true },
    { key: 'items.categories', label: 'Categories', icon: 'Folder', path: '/items/categories', module: 'items', order: 4, isVisible: true },
    { key: 'items.units', label: 'Units of Measure', icon: 'Ruler', path: '/items/units', module: 'items', order: 5, isVisible: true },
    { key: 'items.barcodes', label: 'Barcodes', icon: 'Barcode', path: '/items/barcodes', module: 'items', order: 6, isVisible: true },
  ],
  inventory: [
    { key: 'inventory.dashboard', label: 'Dashboard', icon: 'Home', path: '/inventory', module: 'inventory', order: 1, isVisible: true },
    { key: 'inventory.stock', label: 'Stock Levels', icon: 'Package', path: '/inventory/stock', module: 'inventory', order: 2, isVisible: true },
    { key: 'inventory.warehouses', label: 'Warehouses', icon: 'Warehouse', path: '/inventory/warehouses', module: 'inventory', order: 3, isVisible: true },
    { key: 'inventory.transfers', label: 'Stock Transfers', icon: 'ArrowRightLeft', path: '/inventory/transfers', module: 'inventory', order: 4, isVisible: true },
    { key: 'inventory.adjustments', label: 'Adjustments', icon: 'Edit', path: '/inventory/adjustments', module: 'inventory', order: 5, isVisible: true },
    { key: 'inventory.bom', label: 'Bill of Materials', icon: 'Layers', path: '/inventory/bom', module: 'inventory', order: 6, isVisible: true },
    { key: 'inventory.work-orders', label: 'Work Orders', icon: 'Hammer', path: '/inventory/work-orders', module: 'inventory', order: 7, isVisible: true },
    { key: 'inventory.quality', label: 'Quality Control', icon: 'CheckCircle', path: '/inventory/quality', module: 'inventory', order: 8, isVisible: true },
    { key: 'inventory.landed-cost', label: 'Landed Cost', icon: 'Calculator', path: '/inventory/landed-cost', module: 'inventory', order: 9, isVisible: true },
    { key: 'inventory.imports', label: 'Import Tracking', icon: 'Truck', path: '/inventory/imports', module: 'inventory', order: 10, isVisible: true },
    { key: 'inventory.recipes', label: 'Recipes', icon: 'BookOpen', path: '/inventory/recipes', module: 'inventory', order: 11, isVisible: true },
    { key: 'inventory.alerts', label: 'Stock Alerts', icon: 'AlertTriangle', path: '/inventory/alerts', module: 'inventory', order: 12, isVisible: true },
    { key: 'inventory.livestock', label: 'Livestock Registry', icon: 'Cow', path: '/inventory/livestock', module: 'inventory', order: 13, isVisible: true },
  ],
  'double-entry': [
    { key: 'ledger.dashboard', label: 'Dashboard', icon: 'Home', path: '/ledger', module: 'double-entry', order: 1, isVisible: true },
    { key: 'ledger.chart-of-accounts', label: 'Chart of Accounts', icon: 'BookOpen', path: '/ledger/accounts', module: 'double-entry', order: 2, isVisible: true },
    { key: 'ledger.journal-entries', label: 'Journal Entries', icon: 'FileText', path: '/ledger/journals', module: 'double-entry', order: 3, isVisible: true },
    { key: 'ledger.trial-balance', label: 'Trial Balance', icon: 'BarChart', path: '/ledger/trial-balance', module: 'double-entry', order: 4, isVisible: true },
    { key: 'ledger.financial-statements', label: 'Financial Statements', icon: 'FileBarChart', path: '/ledger/statements', module: 'double-entry', order: 5, isVisible: true },
    { key: 'ledger.budgets', label: 'Budgets', icon: 'Target', path: '/ledger/budgets', module: 'double-entry', order: 6, isVisible: true },
    { key: 'ledger.cost-centers', label: 'Cost Centers', icon: 'Target', path: '/ledger/cost-centers', module: 'double-entry', order: 7, isVisible: true },
    { key: 'ledger.period-close', label: 'Period Close', icon: 'Lock', path: '/ledger/period-close', module: 'double-entry', order: 8, isVisible: true },
  ],
  tax: [
    { key: 'tax.dashboard', label: 'Dashboard', icon: 'Home', path: '/tax', module: 'tax', order: 1, isVisible: true },
    { key: 'tax.vat-return', label: 'VAT Return', icon: 'FileText', path: '/tax/vat-return', module: 'tax', order: 2, isVisible: true },
    { key: 'tax.schedule-c', label: 'Schedule C', icon: 'FileText', path: '/tax/schedule-c', module: 'tax', order: 3, isVisible: true },
    { key: 'tax.tot', label: 'Turnover Tax', icon: 'Percent', path: '/tax/tot', module: 'tax', order: 4, isVisible: true },
    { key: 'tax.wht', label: 'Withholding Tax', icon: 'CreditCard', path: '/tax/wht', module: 'tax', order: 5, isVisible: true },
    { key: 'tax.excise', label: 'Excise Tax', icon: 'Droplet', path: '/tax/excise', module: 'tax', order: 6, isVisible: true },
    { key: 'tax.stamp-duty', label: 'Stamp Duty', icon: 'Stamp', path: '/tax/stamp-duty', module: 'tax', order: 7, isVisible: true },
    { key: 'tax.drrf', label: 'DRRF', icon: 'Shield', path: '/tax/drrf', module: 'tax', order: 8, isVisible: true },
    { key: 'tax.income-tax', label: 'Income Tax', icon: 'Calculator', path: '/tax/income-tax', module: 'tax', order: 9, isVisible: true },
    { key: 'tax.customs', label: 'Customs Duty', icon: 'Shield', path: '/tax/customs', module: 'tax', order: 10, isVisible: true },
  ],
  hr: [
    { key: 'hr.dashboard', label: 'Dashboard', icon: 'Home', path: '/hr', module: 'hr', order: 1, isVisible: true },
    { key: 'hr.employees', label: 'Employees', icon: 'Users', path: '/hr/employees', module: 'hr', order: 2, isVisible: true },
    { key: 'hr.attendance', label: 'Attendance', icon: 'Clock', path: '/hr/attendance', module: 'hr', order: 3, isVisible: true },
    { key: 'hr.leave', label: 'Leave Management', icon: 'Calendar', path: '/hr/leave', module: 'hr', order: 4, isVisible: true },
    { key: 'hr.timesheets', label: 'Timesheets', icon: 'Clock', path: '/hr/timesheets', module: 'hr', order: 5, isVisible: true },
    { key: 'hr.shifts', label: 'Shift Scheduling', icon: 'Calendar', path: '/hr/shifts', module: 'hr', order: 6, isVisible: true },
    { key: 'hr.time-entries', label: 'Time Entries', icon: 'Clock', path: '/hr/time-entries', module: 'hr', order: 7, isVisible: true },
    { key: 'hr.volunteers', label: 'Volunteers', icon: 'UserPlus', path: '/hr/volunteers', module: 'hr', order: 8, isVisible: true },
    { key: 'hr.loan-requests', label: 'Loan Requests', icon: 'CreditCard', path: '/hr/loan-requests', module: 'hr', order: 9, isVisible: true },
    { key: 'hr.reimbursements', label: 'Reimbursements', icon: 'Receipt', path: '/hr/reimbursements', module: 'hr', order: 10, isVisible: true },
  ],
  payroll: [
    { key: 'payroll.dashboard', label: 'Dashboard', icon: 'Home', path: '/payroll', module: 'payroll', order: 1, isVisible: true },
    { key: 'payroll.run', label: 'Run Payroll', icon: 'Play', path: '/payroll/run', module: 'payroll', order: 2, isVisible: true },
    { key: 'payroll.records', label: 'Payroll Records', icon: 'FileText', path: '/payroll/records', module: 'payroll', order: 3, isVisible: true },
    { key: 'payroll.payslips', label: 'Payslips', icon: 'FileText', path: '/payroll/payslips', module: 'payroll', order: 4, isVisible: true },
    { key: 'payroll.deductions', label: 'Deductions', icon: 'Minus', path: '/payroll/deductions', module: 'payroll', order: 5, isVisible: true },
    { key: 'payroll.arrears', label: 'Arrears', icon: 'Clock', path: '/payroll/arrears', module: 'payroll', order: 6, isVisible: true },
    { key: 'payroll.gratitude', label: 'Gratuity', icon: 'Award', path: '/payroll/gratitude', module: 'payroll', order: 7, isVisible: true },
    { key: 'payroll.partner-share', label: 'Partner Profit Share', icon: 'Users', path: '/payroll/partner-share', module: 'payroll', order: 8, isVisible: true },
    { key: 'payroll.utilization', label: 'Utilization Report', icon: 'TrendingUp', path: '/payroll/utilization', module: 'payroll', order: 9, isVisible: true },
    { key: 'payroll.bank-export', label: 'Bank Export', icon: 'Download', path: '/payroll/bank-export', module: 'payroll', order: 10, isVisible: true },
  ],
  projects: [
    { key: 'projects.dashboard', label: 'Dashboard', icon: 'Home', path: '/projects', module: 'projects', order: 1, isVisible: true },
    { key: 'projects.list', label: 'All Projects', icon: 'FolderOpen', path: '/projects/list', module: 'projects', order: 2, isVisible: true },
    { key: 'projects.milestones', label: 'Milestones', icon: 'Flag', path: '/projects/milestones', module: 'projects', order: 3, isVisible: true },
    { key: 'projects.tasks', label: 'Tasks', icon: 'CheckSquare', path: '/projects/tasks', module: 'projects', order: 4, isVisible: true },
    { key: 'projects.timesheets', label: 'Timesheets', icon: 'Clock', path: '/projects/timesheets', module: 'projects', order: 5, isVisible: true },
    { key: 'projects.resources', label: 'Resource Planning', icon: 'Users', path: '/projects/resources', module: 'projects', order: 6, isVisible: true },
    { key: 'projects.work-orders', label: 'Work Orders', icon: 'Hammer', path: '/projects/work-orders', module: 'projects', order: 7, isVisible: true },
    { key: 'projects.schedule', label: 'Production Schedule', icon: 'Calendar', path: '/projects/schedule', module: 'projects', order: 8, isVisible: true },
    { key: 'projects.matters', label: 'Matters/Cases', icon: 'FolderOpen', path: '/projects/matters', module: 'projects', order: 9, isVisible: true },
    { key: 'projects.conflicts', label: 'Conflict Check', icon: 'Search', path: '/projects/conflicts', module: 'projects', order: 10, isVisible: true },
    { key: 'projects.grants', label: 'Grants', icon: 'FileText', path: '/projects/grants', module: 'projects', order: 11, isVisible: true },
    { key: 'projects.crops', label: 'Crop Calendar', icon: 'Calendar', path: '/projects/crops', module: 'projects', order: 12, isVisible: true },
  ],
  crm: [
    { key: 'crm.dashboard', label: 'Dashboard', icon: 'Home', path: '/crm', module: 'crm', order: 1, isVisible: true },
    { key: 'crm.contacts', label: 'Contacts', icon: 'Users', path: '/crm/contacts', module: 'crm', order: 2, isVisible: true },
    { key: 'crm.companies', label: 'Companies', icon: 'Building', path: '/crm/companies', module: 'crm', order: 3, isVisible: true },
    { key: 'crm.deals', label: 'Deals', icon: 'Target', path: '/crm/deals', module: 'crm', order: 4, isVisible: true },
    { key: 'crm.pipelines', label: 'Pipelines', icon: 'GitBranch', path: '/crm/pipelines', module: 'crm', order: 5, isVisible: true },
    { key: 'crm.activities', label: 'Activities', icon: 'Activity', path: '/crm/activities', module: 'crm', order: 6, isVisible: true },
    { key: 'crm.loyalty', label: 'Loyalty Program', icon: 'Gift', path: '/crm/loyalty', module: 'crm', order: 7, isVisible: true },
    { key: 'crm.referrals', label: 'Referrals', icon: 'Share2', path: '/crm/referrals', module: 'crm', order: 8, isVisible: true },
  ],
  trade: [
    { key: 'trade.dashboard', label: 'Dashboard', icon: 'Home', path: '/trade', module: 'trade', order: 1, isVisible: true },
    { key: 'trade.shipments', label: 'Shipments', icon: 'Truck', path: '/trade/shipments', module: 'trade', order: 2, isVisible: true },
    { key: 'trade.documents', label: 'Documents', icon: 'FileText', path: '/trade/documents', module: 'trade', order: 3, isVisible: true },
    { key: 'trade.customs', label: 'Customs Declarations', icon: 'FileText', path: '/trade/customs', module: 'trade', order: 4, isVisible: true },
    { key: 'trade.letters-of-credit', label: 'Letters of Credit', icon: 'CreditCard', path: '/trade/letters-of-credit', module: 'trade', order: 5, isVisible: true },
    { key: 'trade.forex', label: 'Forex Approvals', icon: 'DollarSign', path: '/trade/forex', module: 'trade', order: 6, isVisible: true },
    { key: 'trade.licenses', label: 'Trade Licenses', icon: 'Badge', path: '/trade/licenses', module: 'trade', order: 7, isVisible: true },
    { key: 'trade.proforma', label: 'Proforma Invoices', icon: 'FilePlus', path: '/trade/proforma', module: 'trade', order: 8, isVisible: true },
  ],
  compliance: [
    { key: 'compliance.dashboard', label: 'Dashboard', icon: 'Home', path: '/compliance', module: 'compliance', order: 1, isVisible: true },
    { key: 'compliance.checklists', label: 'Checklists', icon: 'CheckSquare', path: '/compliance/checklists', module: 'compliance', order: 2, isVisible: true },
    { key: 'compliance.agm', label: 'AGM', icon: 'Users', path: '/compliance/agm', module: 'compliance', order: 3, isVisible: true },
    { key: 'compliance.governance', label: 'Governance', icon: 'Gavel', path: '/compliance/governance', module: 'compliance', order: 4, isVisible: true },
    { key: 'compliance.accreditation', label: 'Accreditation', icon: 'Award', path: '/compliance/accreditation', module: 'compliance', order: 5, isVisible: true },
    { key: 'compliance.cyber-audit', label: 'Cyber Audit', icon: 'Shield', path: '/compliance/cyber-audit', module: 'compliance', order: 6, isVisible: true },
    { key: 'compliance.security-assessment', label: 'Security Assessment', icon: 'Search', path: '/compliance/security-assessment', module: 'compliance', order: 7, isVisible: true },
  ],
  security: [
    { key: 'security.dashboard', label: 'Dashboard', icon: 'Home', path: '/security', module: 'security', order: 1, isVisible: true },
    { key: 'security.devices', label: 'Device Control', icon: 'Monitor', path: '/security/devices', module: 'security', order: 2, isVisible: true },
    { key: 'security.iot', label: 'IoT Devices', icon: 'Wifi', path: '/security/iot', module: 'security', order: 3, isVisible: true },
    { key: 'security.nodes', label: 'Network Nodes', icon: 'Network', path: '/security/nodes', module: 'security', order: 4, isVisible: true },
    { key: 'security.infrastructure', label: 'Infrastructure', icon: 'Server', path: '/security/infrastructure', module: 'security', order: 5, isVisible: true },
    { key: 'security.honeypots', label: 'Honeypots', icon: 'Mouse', path: '/security/honeypots', module: 'security', order: 6, isVisible: true },
  ],
};

const MODULE_SECTION_MAP: Record<string, string> = {
  sales: 'revenue',
  purchases: 'expenses',
  banking: 'finance',
  items: 'products',
  inventory: 'operations',
  'double-entry': 'accounting',
  tax: 'compliance',
  hr: 'people',
  payroll: 'people',
  projects: 'operations',
  crm: 'revenue',
  trade: 'operations',
  compliance: 'compliance',
  security: 'admin',
};

const SECTION_DEFINITIONS: Record<string, { label: string; icon: string; order: number }> = {
  revenue: { label: 'Revenue', icon: 'TrendingUp', order: 1 },
  expenses: { label: 'Expenses', icon: 'TrendingDown', order: 2 },
  finance: { label: 'Finance', icon: 'Landmark', order: 3 },
  products: { label: 'Products & Services', icon: 'Package', order: 4 },
  operations: { label: 'Operations', icon: 'Settings', order: 5 },
  accounting: { label: 'Accounting', icon: 'BookOpen', order: 6 },
  compliance: { label: 'Compliance', icon: 'Shield', order: 7 },
  people: { label: 'People', icon: 'Users', order: 8 },
  admin: { label: 'Administration', icon: 'Settings', order: 9 },
};

@Injectable()
export class DynamicNavigationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moduleActivation: ModuleActivationService,
    private readonly sectorConfig: SectorConfigurationService,
  ) {}

  /**
   * Get dynamic navigation for a company based on enabled modules and sector template.
   */
  async getNavigationForCompany(companyId: string): Promise<DynamicNavigationConfig> {
    // Get enabled modules for this company
    const enabledModules = await this.moduleActivation.getModuleCatalog(companyId);
    const enabledModuleKeys = enabledModules
      .filter((m) => m.isEnabled)
      .map((m) => m.key);

    // Get sector template for navigation config
    const sectorTemplate = await this.sectorConfig.getCompanySectorTemplate(companyId);

    // Build navigation items from enabled modules
    const navItems = this.buildNavigationItems(enabledModuleKeys, sectorTemplate);

    // Group into sections
    const sections = this.groupIntoSections(navItems, sectorTemplate);

    // Get quick actions
    const quickActions = this.buildQuickActions(enabledModuleKeys, sectorTemplate);

    // Get user menu
    const userMenu = this.buildUserMenu();

    return { sections, quickActions, userMenu };
  }

  /**
   * Get navigation for a specific sector template (without company context).
   * Useful for preview during registration.
   */
  async getNavigationForSector(sectorTemplateKey: string): Promise<DynamicNavigationConfig> {
    const sectorTemplate = await this.sectorConfig.getSectorTemplateByKey(sectorTemplateKey);
    if (!sectorTemplate) {
      throw new NotFoundException(`Sector template "${sectorTemplateKey}" not found`);
    }

    const navItems = this.buildNavigationItems(sectorTemplate.enabledModules, sectorTemplate);
    const sections = this.groupIntoSections(navItems, sectorTemplate);
    const quickActions = this.buildQuickActions(sectorTemplate.enabledModules, sectorTemplate);
    const userMenu = this.buildUserMenu();

    return { sections, quickActions, userMenu };
  }

  /**
   * Get navigation tree for a company in the format expected by the frontend (NavTreeDto).
   * This is used by the /nav/groups endpoint.
   */
  async getNavTreeForCompany(companyId: string, userRole: string, isSuperUser: boolean, allowedSections: string[]): Promise<NavTreeDto> {
    // Get enabled modules for this company
    const enabledModules = await this.moduleActivation.getModuleCatalog(companyId);
    const enabledModuleKeys = enabledModules
      .filter((m) => m.isEnabled)
      .map((m) => m.key);

    // Get sector template for navigation config
    const sectorTemplate = await this.sectorConfig.getCompanySectorTemplate(companyId);

    // Build navigation items from enabled modules
    const navItems = this.buildNavigationItems(enabledModuleKeys, sectorTemplate);

    // Group into sections
    const sections = this.groupIntoSections(navItems, sectorTemplate);

    // Convert to NavTreeDto format
    const navSections: NavSectionDto[] = sections.map((s) => ({
      key: s.key,
      label: s.label,
      icon: s.icon,
      sectionLabel: true,
    }));

    const navGroups: NavGroupDto[] = sections.map((section) => ({
      key: section.key,
      label: section.label,
      icon: section.icon,
      sectionKey: section.key,
      items: section.items.map((item) => ({
        to: item.path,
        label: item.label,
        icon: item.icon,
        permission: item.requiredPermission,
        priority: item.order,
        isNew: false,
        pinnable: true,
        source: 'dynamic' as const,
      })),
      priority: section.order,
      source: 'dynamic' as const,
    }));

    // Filter groups by section access
    const filteredGroups = navGroups.filter((g) => {
      if (!isSuperUser && g.sectionKey && g.sectionKey !== '__sec_dashboard' && !allowedSections.includes(g.sectionKey)) {
        return false;
      }
      return true;
    });

    // Filter sections by section access
    const visibleSections = isSuperUser
      ? navSections
      : navSections.filter((s) => s.key === '__sec_dashboard' || allowedSections.includes(s.key));

    return {
      sections: visibleSections,
      groups: filteredGroups,
      computedAt: new Date().toISOString(),
      ttl: 300, // 5 minutes
    };
  }

  /**
   * Build navigation items from enabled modules.
   */
  private buildNavigationItems(
    enabledModuleKeys: string[],
    sectorTemplate: SectorTemplateWithModules | null,
  ): NavigationItem[] {
    const items: NavigationItem[] = [];

    for (const moduleKey of enabledModuleKeys) {
      const moduleItems = MODULE_NAVIGATION_MAP[moduleKey];
      if (!moduleItems) continue;

      // Apply sector-specific visibility overrides
      const hiddenModules = sectorTemplate?.navigationConfig?.hideModules as string[] || [];
      const customLinks = sectorTemplate?.navigationConfig?.customLinks as Array<{
        label: string;
        path: string;
        icon: string;
        module: string;
      }> || [];

      for (const item of moduleItems) {
        // Check if this item should be hidden for this sector
        if (hiddenModules.includes(moduleKey)) {
          continue;
        }

        // Check if there's a custom link override
        const customLink = customLinks.find((cl) => cl.path === item.path);
        if (customLink) {
          items.push({
            ...item,
            label: customLink.label,
            icon: customLink.icon,
            path: customLink.path,
          });
        } else {
          items.push(item);
        }
      }
    }

    // Add custom links that don't override existing items
    if (sectorTemplate?.navigationConfig?.customLinks) {
      const customLinks = sectorTemplate.navigationConfig.customLinks as Array<{
        label: string;
        path: string;
        icon: string;
        module: string;
      }>;

      for (const cl of customLinks) {
        const exists = items.some((i) => i.path === cl.path);
        if (!exists) {
          items.push({
            key: `custom.${cl.module}.${cl.path.replace(/\//g, '.')}`,
            label: cl.label,
            icon: cl.icon,
            path: cl.path,
            module: cl.module,
            order: 999,
            isVisible: true,
          });
        }
      }
    }

    return items;
  }

  /**
   * Group navigation items into sections.
   */
  private groupIntoSections(
    items: NavigationItem[],
    sectorTemplate: SectorTemplateWithModules | null,
  ): NavigationSection[] {
    const sectionMap = new Map<string, NavigationItem[]>();

    for (const item of items) {
      const sectionKey = MODULE_SECTION_MAP[item.module] || 'operations';
      if (!sectionMap.has(sectionKey)) {
        sectionMap.set(sectionKey, []);
      }
      sectionMap.get(sectionKey)!.push(item);
    }

    // Apply sector-specific reordering
    const reorderModules = sectorTemplate?.navigationConfig?.reorderModules as string[] || [];

    const sections: NavigationSection[] = [];
    for (const [sectionKey, sectionItems] of sectionMap.entries()) {
      const sectionDef = SECTION_DEFINITIONS[sectionKey] || { label: sectionKey, icon: 'Settings', order: 99 };

      // Sort items within section
      sectionItems.sort((a, b) => {
        // First, check if there's a custom order from sector template
        const aIndex = reorderModules.indexOf(a.module);
        const bIndex = reorderModules.indexOf(b.module);
        if (aIndex !== -1 && bIndex !== -1) {
          return aIndex - bIndex;
        }
        if (aIndex !== -1) return -1;
        if (bIndex !== -1) return 1;
        return a.order - b.order;
      });

      sections.push({
        key: sectionKey,
        label: sectionDef.label,
        icon: sectionDef.icon,
        items: sectionItems,
        order: sectionDef.order,
        isCollapsed: false,
      });
    }

    // Sort sections by order
    sections.sort((a, b) => a.order - b.order);

    return sections;
  }

  /**
   * Build quick actions based on enabled modules.
   */
  private buildQuickActions(
    enabledModuleKeys: string[],
    sectorTemplate: SectorTemplateWithModules | null,
  ): NavigationItem[] {
    const quickActions: NavigationItem[] = [];

    // Default quick actions based on common modules
    const defaultQuickActions: Record<string, NavigationItem[]> = {
      sales: [
        { key: 'quick.create-invoice', label: 'New Invoice', icon: 'Plus', path: '/sales/invoices/new', module: 'sales', order: 1, isVisible: true },
        { key: 'quick.create-estimate', label: 'New Estimate', icon: 'FilePlus', path: '/sales/estimates/new', module: 'sales', order: 2, isVisible: true },
      ],
      purchases: [
        { key: 'quick.create-bill', label: 'New Bill', icon: 'Plus', path: '/purchases/bills/new', module: 'purchases', order: 1, isVisible: true },
        { key: 'quick.create-po', label: 'New Purchase Order', icon: 'ShoppingCart', path: '/purchases/purchase-orders/new', module: 'purchases', order: 2, isVisible: true },
      ],
      banking: [
        { key: 'quick.reconcile', label: 'Reconcile', icon: 'CheckSquare', path: '/banking/reconciliation', module: 'banking', order: 1, isVisible: true },
        { key: 'quick.transfer', label: 'Transfer Funds', icon: 'ArrowRightLeft', path: '/banking/transfers/new', module: 'banking', order: 2, isVisible: true },
      ],
      inventory: [
        { key: 'quick.adjust-stock', label: 'Adjust Stock', icon: 'Edit', path: '/inventory/adjustments/new', module: 'inventory', order: 1, isVisible: true },
        { key: 'quick.transfer-stock', label: 'Transfer Stock', icon: 'ArrowRightLeft', path: '/inventory/transfers/new', module: 'inventory', order: 2, isVisible: true },
      ],
      hr: [
        { key: 'quick.add-employee', label: 'Add Employee', icon: 'UserPlus', path: '/hr/employees/new', module: 'hr', order: 1, isVisible: true },
        { key: 'quick.record-attendance', label: 'Record Attendance', icon: 'Clock', path: '/hr/attendance/record', module: 'hr', order: 2, isVisible: true },
      ],
      projects: [
        { key: 'quick.create-project', label: 'New Project', icon: 'Plus', path: '/projects/new', module: 'projects', order: 1, isVisible: true },
        { key: 'quick.create-task', label: 'New Task', icon: 'Plus', path: '/projects/tasks/new', module: 'projects', order: 2, isVisible: true },
      ],
    };

    for (const moduleKey of enabledModuleKeys) {
      const actions = defaultQuickActions[moduleKey];
      if (actions) {
        quickActions.push(...actions);
      }
    }

    // Limit to top 8 quick actions
    return quickActions.slice(0, 8);
  }

  /**
   * Build user menu (profile, settings, etc.).
   */
  private buildUserMenu(): NavigationItem[] {
    return [
      { key: 'user.profile', label: 'Profile', icon: 'User', path: '/profile', module: 'core', order: 1, isVisible: true },
      { key: 'user.settings', label: 'Settings', icon: 'Settings', path: '/settings', module: 'core', order: 2, isVisible: true },
      { key: 'user.company', label: 'Company Settings', icon: 'Building', path: '/settings/company', module: 'core', order: 3, isVisible: true },
      { key: 'user.modules', label: 'Module Management', icon: 'Puzzle', path: '/settings/modules', module: 'core', order: 4, isVisible: true },
      { key: 'user.billing', label: 'Billing', icon: 'CreditCard', path: '/settings/billing', module: 'core', order: 5, isVisible: true },
      { key: 'user.help', label: 'Help & Support', icon: 'HelpCircle', path: '/help', module: 'core', order: 6, isVisible: true },
      { key: 'user.logout', label: 'Logout', icon: 'LogOut', path: '/logout', module: 'core', order: 7, isVisible: true },
    ];
  }

  /**
   * Get module navigation items for a specific module.
   */
  getModuleNavigation(moduleKey: string): NavigationItem[] {
    return MODULE_NAVIGATION_MAP[moduleKey] || [];
  }

  /**
   * Check if a module is available in navigation.
   */
  isModuleInNavigation(moduleKey: string): boolean {
    return moduleKey in MODULE_NAVIGATION_MAP;
  }

  /**
   * Get all available modules for navigation.
   */
  getAvailableModules(): string[] {
    return Object.keys(MODULE_NAVIGATION_MAP);
  }
}