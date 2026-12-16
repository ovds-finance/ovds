/* eslint-disable */
// Extracted from Reports.tsx — EquityChangesTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { AppTable, AppTd, AppTh, AppTr, Btn, Download, Input, api, formatReportCurrency } from './shared-imports';

const EquityChangesTab: React.FC<{ currency: string; companyId?: string }> = ({ currency, companyId }) => {
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [startDate, setStartDate] = React.useState(`${new Date().getFullYear()}-01-01`);
  const [endDate, setEndDate] = React.useState(new Date().toISOString().slice(0, 10));
  const fmt = (n: number) => formatReportCurrency(n, currency);

  const load = React.useCallback(() => {
    setLoading(true);
    const q = new URLSearchParams({ startDate, endDate });
    if (companyId) q.set('companyId', companyId);
    api.get(`/ovds/reports/changes-in-equity?${q}`)
      .then((r: any) => setData(r.data?.data ?? r.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [startDate, endDate, companyId]);

  React.useEffect(() => { load(); }, [load]);

  const accounts: any[] = data?.accounts ?? [];
  const totals = data?.totals ?? {};

  const exportCSV = () => {
    const rows = [
      'Account,Opening Balance,Net Profit,Other Movements,Dividends Paid,OCI,Closing Balance',
      ...accounts.map((a: any) => `"${a.accountName}",${a.openingBalance},${a.netProfitForPeriod},${a.otherMovements},${a.dividendsPaid},${a.otherComprehensiveIncome},${a.closingBalance}`),
      `TOTAL,${totals.openingBalance ?? 0},${totals.netProfitForPeriod ?? 0},${totals.otherMovements ?? 0},${totals.dividendsPaid ?? 0},${totals.otherComprehensiveIncome ?? 0},${totals.closingBalance ?? 0}`,
    ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows], { type: 'text/csv' }));
    a.download = `equity-changes-${startDate.slice(0, 7)}.csv`; a.click();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Statement of Changes in Equity</h2>
          <p className="text-xs text-slate-500 mt-0.5">IAS 1.106 — Opening balance, net profit, dividends, closing balance per equity account</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-36 text-xs" />
          <span className="text-slate-400 text-xs">to</span>
          <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-36 text-xs" />
          <Btn variant="secondary" size="sm" onClick={load}>Refresh</Btn>
          <Btn variant="primary" size="sm" icon={<Download size={12} />} onClick={exportCSV}>Export CSV</Btn>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="ovds-grid-layout cols-4">
        {[
          { label: 'Opening Equity',    value: totals.openingBalance ?? 0,      color: 'text-slate-700' },
          { label: 'Net Profit',        value: totals.netProfitForPeriod ?? 0,  color: (totals.netProfitForPeriod ?? 0) >= 0 ? 'text-[var(--pro-azure)]' : 'text-rose-600' },
          { label: 'Dividends Paid',    value: -(totals.dividendsPaid ?? 0),    color: 'text-amber-600' },
          { label: 'Closing Equity',    value: totals.closingBalance ?? 0,      color: 'text-violet-700 font-black' },
        ].map((c, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">{c.label}</p>
            <p className={`text-xl font-bold tabular-nums ${c.color}`}>{fmt(c.value)}</p>
          </div>
        ))}
      </div>

      <AppTable>
        <thead><tr>
          <AppTh>Account</AppTh>
          <AppTh align="right">Opening Balance</AppTh>
          <AppTh align="right">Net Profit</AppTh>
          <AppTh align="right">Other Movements</AppTh>
          <AppTh align="right">Dividends Paid</AppTh>
          <AppTh align="right">OCI</AppTh>
          <AppTh align="right">Closing Balance</AppTh>
        </tr></thead>
        <tbody>
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => <tr key={i}>{Array.from({ length: 7 }).map((_, j) => <td key={j} className="px-4 py-3"><div className="h-4 bg-slate-100 rounded animate-pulse" /></td>)}</tr>)
          ) : accounts.length === 0 ? (
            <tr><td colSpan={7} className="py-10 text-center text-sm text-slate-400">No equity accounts found for this period</td></tr>
          ) : (
            <>
              {accounts.map((a: any) => (
                <AppTr key={a.accountId}>
                  <AppTd><div><p className="text-[12px] font-semibold text-slate-800">{a.accountName}</p><p className="ovds-caption">{a.accountCode}</p></div></AppTd>
                  <AppTd align="right"><span className="tabular-nums text-[11px]">{fmt(a.openingBalance)}</span></AppTd>
                  <AppTd align="right"><span className={`tabular-nums text-[11px] font-bold ${a.netProfitForPeriod >= 0 ? 'text-[var(--pro-azure)]' : 'text-rose-600'}`}>{fmt(a.netProfitForPeriod)}</span></AppTd>
                  <AppTd align="right"><span className="tabular-nums text-[11px]">{fmt(a.otherMovements)}</span></AppTd>
                  <AppTd align="right"><span className="tabular-nums text-[11px] text-amber-600">{a.dividendsPaid > 0 ? `(${fmt(a.dividendsPaid)})` : '—'}</span></AppTd>
                  <AppTd align="right"><span className="tabular-nums text-[11px] text-slate-400">{fmt(a.otherComprehensiveIncome)}</span></AppTd>
                  <AppTd align="right"><span className="tabular-nums text-[11px] font-bold text-violet-700">{fmt(a.closingBalance)}</span></AppTd>
                </AppTr>
              ))}
              <tr className="bg-white dark:bg-slate-800/80 border-t-2 border-slate-200 font-bold">
                <AppTd className="text-slate-800 font-black">TOTAL</AppTd>
                <AppTd align="right"><span className="tabular-nums font-black">{fmt(totals.openingBalance ?? 0)}</span></AppTd>
                <AppTd align="right"><span className={`tabular-nums font-black ${(totals.netProfitForPeriod ?? 0) >= 0 ? 'text-[var(--pro-azure-dark)]' : 'text-rose-700'}`}>{fmt(totals.netProfitForPeriod ?? 0)}</span></AppTd>
                <AppTd align="right"><span className="tabular-nums font-black">{fmt(totals.otherMovements ?? 0)}</span></AppTd>
                <AppTd align="right"><span className="tabular-nums font-black text-amber-700">{(totals.dividendsPaid ?? 0) > 0 ? `(${fmt(totals.dividendsPaid)})` : '—'}</span></AppTd>
                <AppTd align="right"><span className="tabular-nums font-black text-slate-400">{fmt(totals.otherComprehensiveIncome ?? 0)}</span></AppTd>
                <AppTd align="right"><span className="tabular-nums font-black text-violet-700 underline decoration-double">{fmt(totals.closingBalance ?? 0)}</span></AppTd>
              </tr>
            </>
          )}
        </tbody>
      </AppTable>
      <p className="text-[10px] text-slate-400 text-right">{data?.iasReference ?? 'IAS 1.106 — Statement of Changes in Equity'}</p>
    </div>
  );
};

// -- IFRS 9 ECL Tab ------------------------------------------------------------

export default EquityChangesTab;
