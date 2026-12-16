/* eslint-disable */
// Extracted from Reports.tsx — Ifrs9EclTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { AppTable, AppTd, AppTh, AppTr, Btn, Download, Input, api, formatReportCurrency } from './shared-imports';

const Ifrs9EclTab: React.FC<{ currency: string; companyId?: string }> = ({ currency, companyId }) => {
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [asOf, setAsOf] = React.useState(new Date().toISOString().slice(0, 10));
  const fmt = (n: number) => formatReportCurrency(n, currency);

  const load = React.useCallback(() => {
    setLoading(true);
    const q = new URLSearchParams({ date: asOf });
    if (companyId) q.set('companyId', companyId);
    api.get(`/ovds/reports/ifrs9-ecl?${q}`)
      .then((r: any) => setData(r.data?.data ?? r.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [asOf, companyId]);

  React.useEffect(() => { load(); }, [load]);

  const buckets: any[] = data?.buckets ?? [];
  const stageSummary: any[] = data?.stageSummary ?? [];
  const totals = data?.totals ?? {};

  const STAGE_COLORS = ['text-[var(--pro-azure)]', 'text-amber-600', 'text-rose-600'];
  const STAGE_BG = ['bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)]', 'bg-amber-50 border-amber-200', 'bg-rose-50 border-rose-200'];

  const exportCSV = () => {
    const rows = [
      'Bucket,Stage,Loss Rate,Gross Amount,ECL Provision,Invoice Count',
      ...buckets.map((b: any) => `"${b.label}",${b.stage},${b.rate},${b.grossAmount},${b.eclProvision},${b.invoiceCount}`),
    ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows], { type: 'text/csv' }));
    a.download = `ifrs9-ecl-${asOf}.csv`; a.click();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">IFRS 9 — Expected Credit Loss (ECL)</h2>
          <p className="text-xs text-slate-500 mt-0.5">Simplified approach (IFRS 9.5.5.15) · Provision matrix on AR aging buckets</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="ovds-caption">As of:</span>
          <Input type="date" value={asOf} onChange={e => setAsOf(e.target.value)} className="w-36 text-xs" />
          <Btn variant="secondary" size="sm" onClick={load}>Refresh</Btn>
          <Btn variant="primary" size="sm" icon={<Download size={12} />} onClick={exportCSV}>Export CSV</Btn>
        </div>
      </div>

      {/* Stage summary */}
      <div className="ovds-grid-layout cols-3">
        {stageSummary.map((s: any, i: number) => (
          <div key={s.stage} className={`p-4 rounded-xl border ${STAGE_BG[i]}`}>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Stage {s.stage}</p>
            <p className="text-[11px] text-slate-600 mb-2">{s.description}</p>
            <p className={`text-xl font-black tabular-nums ${STAGE_COLORS[i]}`}>{fmt(s.eclProvision)}</p>
            <p className="text-[10px] text-slate-400 mt-1">on {fmt(s.grossAmount)} gross · {s.invoiceCount} invoices</p>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="ovds-grid-layout cols-4">
        {[
          { label: 'Gross Receivables',   value: totals.grossReceivables ?? 0,   color: 'text-slate-800' },
          { label: 'Total ECL Provision', value: totals.totalEclProvision ?? 0,  color: 'text-rose-600' },
          { label: 'Net Carrying Amount', value: totals.netCarryingAmount ?? 0,  color: 'text-[var(--pro-azure-dark)]' },
          { label: 'Effective Loss Rate', value: totals.effectiveLossRate ?? '0%', isText: true, color: 'text-amber-600' },
        ].map((c: any, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">{c.label}</p>
            <p className={`text-xl font-bold tabular-nums ${c.color}`}>{c.isText ? c.value : fmt(c.value)}</p>
          </div>
        ))}
      </div>

      {/* Provision matrix table */}
      <AppTable>
        <thead><tr>
          <AppTh>Aging Bucket</AppTh>
          <AppTh>Stage</AppTh>
          <AppTh align="right">Loss Rate</AppTh>
          <AppTh align="right">Gross Amount</AppTh>
          <AppTh align="right">ECL Provision</AppTh>
          <AppTh align="right">Invoices</AppTh>
        </tr></thead>
        <tbody>
          {loading ? (
            Array.from({ length: 7 }).map((_, i) => <tr key={i}>{Array.from({ length: 6 }).map((_, j) => <td key={j} className="px-4 py-3"><div className="h-4 bg-slate-100 rounded animate-pulse" /></td>)}</tr>)
          ) : buckets.map((b: any) => (
            <AppTr key={b.label}>
              <AppTd><span className="text-[12px] font-semibold text-slate-800">{b.label}</span></AppTd>
              <AppTd><span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STAGE_BG[b.stage - 1]}`}>Stage {b.stage}</span></AppTd>
              <AppTd align="right"><span className="tabular-nums text-[11px] font-bold text-slate-600">{(b.rate * 100).toFixed(1)}%</span></AppTd>
              <AppTd align="right"><span className="tabular-nums text-[11px]">{fmt(b.grossAmount)}</span></AppTd>
              <AppTd align="right"><span className={`tabular-nums text-[11px] font-bold ${b.eclProvision > 0 ? 'text-rose-600' : 'text-slate-400'}`}>{fmt(b.eclProvision)}</span></AppTd>
              <AppTd align="right"><span className="tabular-nums text-[11px] text-slate-500">{b.invoiceCount}</span></AppTd>
            </AppTr>
          ))}
        </tbody>
      </AppTable>

      {/* Suggested journal entry */}
      {data?.journalEntry && (
        <div className="p-4 bg-violet-50 dark:bg-violet-900/10 border border-violet-200 dark:border-violet-800 rounded-xl text-[11px]">
          <p className="font-bold text-violet-700 dark:text-violet-400 mb-2">Suggested Journal Entry (IFRS 9.5.5)</p>
          <div className="space-y-1 font-mono">
            <div className="flex justify-between"><span className="text-slate-600">Dr {data.journalEntry.debit.account}</span><span className="font-bold text-rose-600">{fmt(data.journalEntry.debit.amount)}</span></div>
            <div className="flex justify-between pl-6"><span className="text-slate-600">Cr {data.journalEntry.credit.account}</span><span className="font-bold text-[var(--pro-azure)]">{fmt(data.journalEntry.credit.amount)}</span></div>
          </div>
        </div>
      )}
      <p className="text-[10px] text-slate-400 text-right">{data?.ifrsReference ?? 'IFRS 9.5.5 — Impairment (Simplified Approach)'}</p>
    </div>
  );
};

// -- Tax Liability Dashboard Tab -----------------------------------------------

export default Ifrs9EclTab;
