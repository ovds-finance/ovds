export interface DefaultAccountSeed {
  code: string;
  name: string;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';
  systemCode: string | null;
  isSystem: boolean;
}

// Default Chart of Accounts seeded for every new tenant (Akaunting blueprint).
export const DEFAULT_CHART: DefaultAccountSeed[] = [
  { code: '1000', name: 'Cash on Hand', type: 'ASSET', systemCode: 'CASH', isSystem: true },
  { code: '1100', name: 'Accounts Receivable', type: 'ASSET', systemCode: 'AR', isSystem: true },
  { code: '1200', name: 'Purchase Tax Recoverable', type: 'ASSET', systemCode: 'PURCHASE_TAX', isSystem: true },
  { code: '2000', name: 'Accounts Payable', type: 'LIABILITY', systemCode: 'AP', isSystem: true },
  { code: '2100', name: 'Sales Tax Payable', type: 'LIABILITY', systemCode: 'SALES_TAX', isSystem: true },
  { code: '3000', name: "Owner's Equity", type: 'EQUITY', systemCode: 'OWNER_EQUITY', isSystem: true },
  { code: '3100', name: 'Retained Earnings', type: 'EQUITY', systemCode: 'RETAINED_EARNINGS', isSystem: true },
  { code: '4000', name: 'Sales Revenue', type: 'INCOME', systemCode: 'DEFAULT_SALES', isSystem: false },
  { code: '5000', name: 'General Expenses', type: 'EXPENSE', systemCode: 'DEFAULT_EXPENSE', isSystem: false },
  { code: '5100', name: 'Foreign Exchange Gain/Loss', type: 'EXPENSE', systemCode: 'FX_GAIN_LOSS', isSystem: false },
];

export interface AccountCreatePort {
  createMany(args: { data: Record<string, unknown>[] }): Promise<unknown>;
}

export async function seedDefaultChart(
  tx: AccountCreatePort,
  scope: { tenantId: string; organizationUnitId: string; currencyCode: string },
) {
  return tx.createMany({
    data: DEFAULT_CHART.map((row) => ({
      tenantId: scope.tenantId,
      organizationUnitId: scope.organizationUnitId,
      currencyCode: scope.currencyCode,
      code: row.code,
      name: row.name,
      type: row.type,
      systemCode: row.systemCode,
      isSystem: row.isSystem,
    })),
  });
}
