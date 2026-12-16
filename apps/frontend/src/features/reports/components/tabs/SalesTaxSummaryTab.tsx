/* eslint-disable */
// Extracted from Reports.tsx — SalesTaxSummaryTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { Amount, AppTable, AppTd, AppTh, AppTr, Btn, Card, Icon, Select, api, formatReportCurrency } from './shared-imports';

const SalesTaxSummaryTab: React.FC<{ currency: string }> = ({ currency }) => {
  const [data, setData] = React.useState<any>(null);
const [loading, setLoading] = React.useState(true);
const [year, setYear] = React.useState(new Date().getFullYear());
const fmt = (n: number) => formatReportCurrency(n, currency);

  React.useEffect(() => {
    setLoading(true);
api.get(`/ovds/reports/sales-tax-summary?year=${year}`)
      .then((r: any) => setData(r.data.data || r.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [year]);
const months = Array.from({ length: 12 }, (_, i) =>
    new Date(year, i).toLocaleString('en-US', { month: 'short' })
  );

  // Normalize API response — backend returns { year, months: [...] } or { rows: [...] }
  // When data is null (API failed or no data yet), show zero-filled rows
  const rows: any[] = (data?.months ?? data?.rows ?? months.map((m, i) => ({
    month: m,
    taxableRevenue: 0,
    vatCollected: 0,
    vatPaid: 0,
    netVat: 0,
    withholdingTax: 0 }))).map((r: any, i: number) => ({
    month: r.month ?? months[i] ?? String(i + 1),
    taxableRevenue: r.taxableRevenue ?? r.totalSales ?? 0,
    vatCollected:   r.vatCollected   ?? r.outputVat  ?? 0,
    vatPaid:        r.vatPaid        ?? r.inputVat   ?? 0,
    netVat:         r.netVat         ?? ((r.outputVat ?? 0) - (r.inputVat ?? 0)),
    withholdingTax: r.withholdingTax ?? r.wht        ?? 0 }));
const totals = rows.reduce((acc, r) => ({
    taxableRevenue: acc.taxableRevenue + (r.taxableRevenue ?? 0),
    vatCollected:   acc.vatCollected   + (r.vatCollected   ?? 0),
    vatPaid:        acc.vatPaid        + (r.vatPaid        ?? 0),
    netVat:         acc.netVat         + (r.netVat         ?? 0),
    withholdingTax: acc.withholdingTax + (r.withholdingTax ?? 0) }), { taxableRevenue: 0, vatCollected: 0, vatPaid: 0, netVat: 0, withholdingTax: 0 });
return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Icon name="RECEIPT" className="text-[var(--pro-azure)]" />
            Sales Tax Summary
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">VAT collected, input VAT, withholding tax — monthly breakdown</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(year)} onChange={e => setYear(Number(e))} className="w-24">
            {[year - 1, year, year + 1].map(y => <option key={y} value={y}>{y}</option>)}
          </Select>
          <Btn
            variant="primary"
            size="sm"
            icon={<Icon name="DOWNLOAD" size={12} />}
            onClick={() => {
              const csv = ['Month,Taxable Revenue,VAT Collected,Input VAT,Net VAT,Withholding Tax',
                ...rows.map(r => `${r.month},${r.taxableRevenue},${r.vatCollected},${r.vatPaid},${r.netVat},${r.withholdingTax}`)
              ].join('\n');
              const a = document.createElement('a');
              a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
              a.download = `sales_tax_${year}.csv`;
              a.click();
            }}
          >
            Export CSV
          </Btn>
        </div>
      </div>

      {/* Summary cards */}
      <div className="ovds-grid-layout cols-4">
        {[
          { label: 'Taxable Revenue',  value: totals.taxableRevenue,  color: 'text-slate-800 dark:text-white', icon: 'TREND_UP' as const },
          { label: 'VAT Collected (15%)', value: totals.vatCollected, color: 'text-[var(--pro-azure)]', icon: 'RECEIPT' as const },
          { label: 'Input VAT Paid',   value: totals.vatPaid,         color: 'text-rose-600', icon: 'BANKNOTE' as const },
          { label: 'Net VAT Payable',  value: totals.netVat,          color: totals.netVat >= 0 ? 'text-amber-600' : 'text-[var(--pro-azure)]', icon: 'WALLET' as const },
        ].map((c, i) => (
          <Card key={i} className="p-4 border-l-4 border-l-slate-200 dark:border-l-slate-700">
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1.5">
              <Icon name={c.icon} size={10} className="text-slate-400" />
              {c.label}
            </p>
            <p className={`text-xl font-black tabular-nums ${c.color}`}>
              <Amount value={c.value} currency={currency} />
            </p>
          </Card>
        ))}
      </div>

      {/* Monthly table */}
      <AppTable>
        <thead>
          <tr>
            <AppTh>Month</AppTh>
            <AppTh align="right">Taxable Revenue</AppTh>
            <AppTh align="right">VAT Collected</AppTh>
            <AppTh align="right">Input VAT</AppTh>
            <AppTh align="right">Net VAT</AppTh>
            <AppTh align="right">Withholding Tax</AppTh>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 6 }).map((_unused, i) => (
              <tr key={i} className="border-b border-slate-100 dark:border-slate-700/50">
                {Array.from({ length: 6 }).map((_, j) => (
                  <td key={j} className="px-4 py-3"><div className="h-4 bg-slate-100 dark:bg-slate-700 rounded animate-pulse" /></td>
                ))}
              </tr>
            ))
          ) : (
            <>
              {rows.map((r: any, i: number) => (
                <AppTr key={i}>
                  <AppTd className="font-bold">{r.month}</AppTd>
                  <AppTd align="right"><Amount value={r.taxableRevenue ?? 0} currency={currency} /></AppTd>
                  <AppTd align="right" className="text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure)] font-bold">
                    <Amount value={r.vatCollected ?? 0} currency={currency} />
                  </AppTd>
                  <AppTd align="right" className="text-rose-600 dark:text-rose-400">
                    <Amount value={r.vatPaid ?? 0} currency={currency} />
                  </AppTd>
                  <AppTd align="right" className={`font-semibold ${(r.netVat ?? 0) >= 0 ? 'text-amber-700 dark:text-amber-500' : 'text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure)]'}`}>
                    <Amount value={r.netVat ?? 0} currency={currency} />
                  </AppTd>
                  <AppTd align="right"><Amount value={r.withholdingTax ?? 0} currency={currency} /></AppTd>
                </AppTr>
              ))}
              <tr className="bg-white dark:bg-slate-800/80 border-t-2 border-slate-200 dark:border-slate-600 font-bold">
                <AppTd className="text-slate-800 dark:text-white">TOTAL</AppTd>
                <AppTd align="right" className="text-slate-800 dark:text-white"><Amount value={totals.taxableRevenue} currency={currency} /></AppTd>
                <AppTd align="right" className="text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure)] font-black"><Amount value={totals.vatCollected} currency={currency} /></AppTd>
                <AppTd align="right" className="text-rose-700 dark:text-rose-500 font-black"><Amount value={totals.vatPaid} currency={currency} /></AppTd>
                <AppTd align="right" className={`font-black underline decoration-double ${totals.netVat >= 0 ? 'text-amber-700 dark:text-amber-500' : 'text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure)]'}`}>
                  <Amount value={totals.netVat} currency={currency} />
                </AppTd>
                <AppTd align="right" className="text-slate-800 dark:text-white"><Amount value={totals.withholdingTax} currency={currency} /></AppTd>
              </tr>
            </>
          )}
        </tbody>
      </AppTable>

      <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-xl">
        <Icon name="WARNING" className="text-amber-600 dark:text-amber-400 shrink-0" size={18} />
        <div className="text-[11px] text-amber-700 dark:text-amber-400">
          <p className="font-bold mb-1 uppercase tracking-tight">ERCA Compliance — Proclamation No. 1341/2024</p>
          <p className="leading-relaxed">VAT returns must be filed by the 30th of the following month. Late filing penalty: ETB 500/day (max ETB 50,000). Late payment: 2%/month compounded. Ensure all invoices carry ERCA QR codes.</p>
        </div>
      </div>
    </div>
  );
};

// -- Custom Report Builder Tab -------------------------------------------------
export type BuilderField = { key: string; label: string; type: 'currency' | 'number' | 'text' | 'date'; source: string };
export type BuilderFilter = { field: string; op: 'eq' | 'gt' | 'lt' | 'contains' | 'between'; value: string; value2?: string };
export type BuilderViewMode = 'table' | 'summary';

const SOURCE_ICON: Record<string, string> = {
  invoices: 'INVOICE', bills: 'RECEIPT', payroll: 'PAYROLL',
  employees: 'EMPLOYEE', journal: 'JOURNAL',
};
const SOURCE_COLOR: Record<string, string> = {
  invoices:  'indigo', bills: 'amber', payroll: 'violet',
  employees: 'sky',     journal: 'rose',
};

export const BUILDER_SOURCES = [
  { key: 'invoices',  label: 'Invoices',        endpoint: '/ovds/invoices?limit=500',       desc: 'Sales invoices & receivables' },
  { key: 'bills',     label: 'Bills',           endpoint: '/ovds/bills?limit=500',          desc: 'Vendor bills & payables' },
  { key: 'payroll',   label: 'Payroll Records', endpoint: '/payroll?limit=500',                desc: 'Salary & deduction records' },
  { key: 'employees', label: 'Employees',       endpoint: '/hr/employees?limit=500',           desc: 'HR & headcount data' },
  { key: 'journal',   label: 'Journal Entries', endpoint: '/ovds/journal-entries?limit=500', desc: 'General ledger entries' },
];
export const SOURCE_FIELDS: Record<string, BuilderField[]> = {
  invoices: [
    { key: 'invoiceNumber', label: 'Invoice #',    type: 'text',     source: 'invoices' },
    { key: 'customerName',  label: 'Customer',     type: 'text',     source: 'invoices' },
    { key: 'date',          label: 'Date',         type: 'date',     source: 'invoices' },
    { key: 'dueDate',       label: 'Due Date',     type: 'date',     source: 'invoices' },
    { key: 'totalAmount',   label: 'Total Amount', type: 'currency', source: 'invoices' },
    { key: 'vatAmount',     label: 'VAT Amount',   type: 'currency', source: 'invoices' },
    { key: 'status',        label: 'Status',       type: 'text',     source: 'invoices' },
  ],
  bills: [
    { key: 'billNumber',    label: 'Bill #',       type: 'text',     source: 'bills' },
    { key: 'vendorName',    label: 'Vendor',       type: 'text',     source: 'bills' },
    { key: 'date',          label: 'Date',         type: 'date',     source: 'bills' },
    { key: 'dueDate',       label: 'Due Date',     type: 'date',     source: 'bills' },
    { key: 'totalAmount',   label: 'Total Amount', type: 'currency', source: 'bills' },
    { key: 'status',        label: 'Status',       type: 'text',     source: 'bills' },
  ],
  payroll: [
    { key: 'employeeName',    label: 'Employee',     type: 'text',     source: 'payroll' },
    { key: 'month',           label: 'Month',        type: 'number',   source: 'payroll' },
    { key: 'year',            label: 'Year',         type: 'number',   source: 'payroll' },
    { key: 'grossTotal',      label: 'Gross Pay',    type: 'currency', source: 'payroll' },
    { key: 'netPay',          label: 'Net Pay',      type: 'currency', source: 'payroll' },
    { key: 'incomeTax',       label: 'Income Tax',   type: 'currency', source: 'payroll' },
    { key: 'employeePension', label: 'Pension',      type: 'currency', source: 'payroll' },
    { key: 'status',          label: 'Status',       type: 'text',     source: 'payroll' },
  ],
  employees: [
    { key: 'firstName',        label: 'First Name',     type: 'text',     source: 'employees' },
    { key: 'lastName',         label: 'Last Name',      type: 'text',     source: 'employees' },
    { key: 'departmentName',   label: 'Department',     type: 'text',     source: 'employees' },
    { key: 'baseSalary',       label: 'Base Salary',    type: 'currency', source: 'employees' },
    { key: 'payrollStatus',    label: 'Payroll Status', type: 'text',     source: 'employees' },
    { key: 'employmentNature', label: 'Employment',     type: 'text',     source: 'employees' },
  ],
  journal: [
    { key: 'reference',   label: 'Reference',    type: 'text',     source: 'journal' },
    { key: 'date',        label: 'Date',         type: 'date',     source: 'journal' },
    { key: 'description', label: 'Description',  type: 'text',     source: 'journal' },
    { key: 'totalDebit',  label: 'Total Debit',  type: 'currency', source: 'journal' },
    { key: 'totalCredit', label: 'Total Credit', type: 'currency', source: 'journal' },
    { key: 'status',      label: 'Status',       type: 'text',     source: 'journal' },
  ],
};

export default SalesTaxSummaryTab;
