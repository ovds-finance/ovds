/* eslint-disable */
// Extracted from Reports.tsx — ConsolidationTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { AlertTriangle, AppTable, AppTd, AppTh, AppTr, BookOpen, Btn, Building2, Download, Layers, RefreshCw, XCircle, formatReportCurrency, toast, useConsolidation } from './shared-imports';

const ConsolidationTab: React.FC<{ currency: string; companyId?: string }> = ({ currency, companyId }) => {
  const now = new Date();
  const [parentId,   setParentId]   = React.useState(companyId ?? '');
  const [asOfDate,   setAsOfDate]   = React.useState(now.toISOString().slice(0, 10));
  const [startDate,  setStartDate]  = React.useState(`${now.getFullYear()}-01-01`);
  const [endDate,    setEndDate]    = React.useState(now.toISOString().slice(0, 10));
  const [hasRun,     setHasRun]     = React.useState(false);

  const { data, loading, error, refetch } = useConsolidation(
    hasRun ? parentId : undefined,
    asOfDate, startDate, endDate,
  );

  const fmt = (n: number) => formatReportCurrency(n, currency);

  const runConsolidation = () => {
    if (!parentId) { toast.error('Select a parent company ID first'); return; }
    setHasRun(true);
    refetch();
  };

  React.useEffect(() => {
    if (companyId) { setParentId(companyId); }
  }, [companyId]);

  // Export consolidated BS + PL as CSV
  const exportCSV = () => {
    if (!data) return;
    const rows: string[] = [
      `IFRS 10 — Consolidated Financial Statements`,
      `Parent: ${data.parentCompanyName}  |  Period: ${data.period}  |  As of: ${data.asOf}`,
      `Subsidiaries: ${data.subsidiaries.map(s => `${s.companyName} (${s.ownershipPct}%)`).join(', ')}`,
      '',
      'CONSOLIDATED BALANCE SHEET',
      'Account,Type,Parent,Subsidiaries Total,Before Elim,Eliminations,NCI,Consolidated',
      ...data.balanceSheet.assets.map(l =>
        `"${l.accountName}",ASSET,${l.parentAmount},${l.totalBeforeElim - l.parentAmount},${l.totalBeforeElim},${l.eliminations},${l.nciAllocation},${l.consolidatedAmount}`
      ),
      ...data.balanceSheet.liabilities.map(l =>
        `"${l.accountName}",LIABILITY,${l.parentAmount},${l.totalBeforeElim - l.parentAmount},${l.totalBeforeElim},${l.eliminations},${l.nciAllocation},${l.consolidatedAmount}`
      ),
      ...data.balanceSheet.equity.map(l =>
        `"${l.accountName}",EQUITY,${l.parentAmount},${l.totalBeforeElim - l.parentAmount},${l.totalBeforeElim},${l.eliminations},${l.nciAllocation},${l.consolidatedAmount}`
      ),
      `TOTAL ASSETS,,,,,,,${data.balanceSheet.totalAssets}`,
      `TOTAL LIAB & EQUITY,,,,,,,${data.balanceSheet.totalLiabAndEquity}`,
      `NCI,,,,,,,${data.balanceSheet.nci}`,
      '',
      'CONSOLIDATED INCOME STATEMENT',
      'Account,Type,Parent,Subsidiaries Total,Before Elim,Eliminations,NCI,Consolidated',
      ...data.incomeStatement.revenue.map(l =>
        `"${l.accountName}",REVENUE,${l.parentAmount},${l.totalBeforeElim - l.parentAmount},${l.totalBeforeElim},${l.eliminations},${l.nciAllocation},${l.consolidatedAmount}`
      ),
      ...data.incomeStatement.expenses.map(l =>
        `"${l.accountName}",EXPENSE,${l.parentAmount},${l.totalBeforeElim - l.parentAmount},${l.totalBeforeElim},${l.eliminations},${l.nciAllocation},${l.consolidatedAmount}`
      ),
      `GROUP NET PROFIT,,,,,,,${data.incomeStatement.groupNetProfit}`,
      `NCI SHARE OF PROFIT,,,,,,,${data.incomeStatement.nciShareOfProfit}`,
      `PARENT SHARE OF PROFIT,,,,,,,${data.incomeStatement.parentShareOfProfit}`,
    ];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
    a.download = `ifrs10-consolidation-${asOfDate}.csv`;
    a.click();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Layers size={16} className="text-violet-500" />
            IFRS 10 — Group Consolidation
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Line-by-line aggregation · Intercompany elimination · NCI allocation per IFRS 10.22
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="ovds-caption">As of:</span>
          <input
            type="date" value={asOfDate}
            onChange={e => setAsOfDate(e.target.value)}
            className="text-xs border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-1.5 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-teal-400 w-36"
          />
          <span className="ovds-caption">Period:</span>
          <input
            type="date" value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="text-xs border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-1.5 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-teal-400 w-36"
          />
          <span className="ovds-caption">→</span>
          <input
            type="date" value={endDate}
            onChange={e => setEndDate(e.target.value)}
            className="text-xs border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-1.5 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-teal-400 w-36"
          />
          <Btn variant="primary" size="sm" onClick={runConsolidation} disabled={loading} icon={<RefreshCw size={11} className={loading ? 'animate-spin' : ''} />}>
            {loading ? 'Consolidating…' : hasRun ? 'Refresh' : 'Consolidate'}
          </Btn>
          {data && <Btn variant="secondary" size="sm" onClick={exportCSV} icon={<Download size={11} />}>CSV</Btn>}
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-3">
          <AlertTriangle size={15} className="text-amber-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-amber-700 dark:text-amber-400">Consolidation unavailable</p>
            <p className="text-[11px] text-amber-600 dark:text-amber-500 mt-0.5">{error?.message ?? String(error)}</p>
            <p className="text-[10px] text-slate-400 mt-2">
              To enable consolidation: go to Company Settings → IFRS → Group Structure and define subsidiary companies with ownership percentages.
            </p>
          </div>
        </div>
      )}

      {/* Not started */}
      {!hasRun && !loading && !error && (
        <div className="ovds-empty py-20">
          <Layers size={28} className="text-violet-400 mb-3" />
          <p className="font-semibold text-slate-700 dark:text-slate-300">Run Consolidation</p>
          <p className="text-[11px] text-slate-400 mt-1 max-w-sm text-center">
            Click "Consolidate" to aggregate subsidiary financials, eliminate intercompany transactions,
            and produce IFRS 10-compliant group statements.
          </p>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
          ))}
        </div>
      )}

      {/* Results */}
      {data && !loading && (
        <div className="space-y-5">

          {/* Group summary KPIs */}
          <div className="ovds-grid-layout cols-4">
            {[
              { label: 'Group Revenue',         value: data.incomeStatement.totalRevenue,        color: 'text-[var(--pro-azure)]' },
              { label: 'Group Net Profit',       value: data.incomeStatement.groupNetProfit,      color: data.incomeStatement.groupNetProfit >= 0 ? 'text-[var(--pro-azure-dark)]' : 'text-rose-700' },
              { label: 'Parent Share',           value: data.incomeStatement.parentShareOfProfit, color: 'text-slate-800 dark:text-slate-100' },
              { label: 'NCI Share',              value: data.incomeStatement.nciShareOfProfit,    color: 'text-violet-600' },
            ].map((c, i) => (
              <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">{c.label}</p>
                <p className={`text-xl font-bold tabular-nums ${c.color}`}>{fmt(c.value)}</p>
              </div>
            ))}
          </div>

          {/* Subsidiaries + Eliminations strip */}
          <div className="ovds-grid-layout cols-2">
            {/* Subsidiaries */}
            <div className="ovds-widget-card p-4">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                <Building2 size={13} className="text-violet-500" /> Group Entities
              </p>
              <div className="space-y-2">
                {/* Parent */}
                <div className="flex items-center justify-between px-3 py-2 bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-800 rounded-xl">
                  <div>
                    <p className="text-[11px] font-black text-violet-700 dark:text-violet-400">{data.parentCompanyName}</p>
                    <p className="text-[9px] text-slate-400 uppercase tracking-wide">Parent Company</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-violet-600 text-white rounded-full">100%</span>
                </div>
                {/* Subsidiaries */}
                {data.subsidiaries.map(s => (
                  <div key={s.companyId} className="flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl">
                    <div>
                      <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">{s.companyName}</p>
                      <p className="text-[9px] text-slate-400">
                        {s.currency} · FX rate {s.fxRate ? s.fxRate.toFixed(4) : '—'}
                        {s.nciPct && s.nciPct > 0 && ` · NCI ${s.nciPct}%`}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${s.ownershipPct >= 100 ? 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)]' : 'bg-amber-100 text-amber-700'}`}>
                        {s.ownershipPct}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Eliminations */}
            <div className="ovds-widget-card p-4">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                <XCircle size={13} className="text-rose-500" /> Intercompany Eliminations (IFRS 10.B86)
              </p>
              {data.eliminations.length === 0 ? (
                <p className="text-[11px] text-slate-400 text-center py-4">No intercompany transactions found for this period</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {data.eliminations.map((e, i) => (
                    <div key={i} className="px-3 py-2 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900 rounded-xl">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[10px] font-semibold text-rose-700 dark:text-rose-400 leading-tight">{e.description}</p>
                        <span className="text-[10px] font-black text-rose-600 shrink-0">{fmt(e.amount ?? 0)}</span>
                      </div>
                      <div className="text-[9px] text-slate-400 mt-1 font-mono">
                        Dr {e.debitAccount} / Cr {e.creditAccount}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {/* Elimination summary */}
              {data.eliminationSummary && (
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  {[
                    { label: 'Interco Sales',  value: data.eliminationSummary.totalIntercoSales },
                    { label: 'Interco Loans',  value: data.eliminationSummary.totalIntercoLoans },
                    { label: 'Dividends',      value: data.eliminationSummary.totalDividendsEliminated },
                  ].filter(r => r.value > 0).map((r, i) => (
                    <div key={i} className="flex justify-between text-[10px]">
                      <span className="text-slate-500">{r.label} eliminated</span>
                      <span className="font-bold text-rose-600">{fmt(r.value)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Consolidated Balance Sheet */}
          <div className="ovds-widget-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Consolidated Statement of Financial Position
              </p>
              <div className="flex items-center gap-3">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${data.balanceSheet.isBalanced ? 'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)]' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                  {data.balanceSheet.isBalanced ? 'Balanced ✓' : 'Imbalanced ✗'}
                </span>
                <span className="text-[10px] text-slate-400">As of {data.asOf}</span>
              </div>
            </div>
            <AppTable>
              <thead><tr>
                <AppTh>Account</AppTh>
                <AppTh align="right">Parent</AppTh>
                <AppTh align="right">Subsidiaries</AppTh>
                <AppTh align="right">Eliminations</AppTh>
                <AppTh align="right">NCI</AppTh>
                <AppTh align="right">Consolidated</AppTh>
              </tr></thead>
              <tbody>
                {/* Assets */}
                <tr className="bg-[var(--pro-azure-50)]/50 dark:bg-green-950/10">
                  <td colSpan={6} className="px-4 py-2 text-[10px] font-black text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)] uppercase tracking-wider">ASSETS</td>
                </tr>
                {data.balanceSheet.assets.filter(l => l.totalBeforeElim !== 0 || l.consolidatedAmount !== 0).map((l, i) => (
                  <AppTr key={i}>
                    <AppTd><span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">{l.accountName}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px]">{fmt(l.parentAmount)}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-violet-600">{fmt(l.totalBeforeElim - l.parentAmount)}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-rose-500">{l.eliminations !== 0 ? `(${fmt(l.eliminations)})` : '—'}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-slate-400">{l.nciAllocation !== 0 ? fmt(l.nciAllocation) : '—'}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] font-bold text-slate-800 dark:text-slate-100">{fmt(l.consolidatedAmount)}</span></AppTd>
                  </AppTr>
                ))}
                <tr className="bg-[var(--pro-azure-50)] dark:bg-green-950/20 border-t-2 border-[var(--pro-azure-100)] dark:border-green-800">
                  <td colSpan={5} className="px-4 py-2 text-[11px] font-black text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)]">TOTAL ASSETS</td>
                  <td className="px-4 py-2 text-right text-[13px] font-black tabular-nums text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)] underline decoration-double">{fmt(data.balanceSheet.totalAssets)}</td>
                </tr>

                {/* Liabilities */}
                <tr className="bg-rose-50/50 dark:bg-rose-950/10">
                  <td colSpan={6} className="px-4 py-2 text-[10px] font-black text-rose-700 dark:text-rose-400 uppercase tracking-wider">LIABILITIES</td>
                </tr>
                {data.balanceSheet.liabilities.filter(l => l.totalBeforeElim !== 0 || l.consolidatedAmount !== 0).map((l, i) => (
                  <AppTr key={i}>
                    <AppTd><span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">{l.accountName}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px]">{fmt(l.parentAmount)}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-violet-600">{fmt(l.totalBeforeElim - l.parentAmount)}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-rose-500">{l.eliminations !== 0 ? `(${fmt(l.eliminations)})` : '—'}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-slate-400">{l.nciAllocation !== 0 ? fmt(l.nciAllocation) : '—'}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] font-bold text-slate-800 dark:text-slate-100">{fmt(l.consolidatedAmount)}</span></AppTd>
                  </AppTr>
                ))}

                {/* Equity */}
                <tr className="bg-violet-50/50 dark:bg-violet-950/10">
                  <td colSpan={6} className="px-4 py-2 text-[10px] font-black text-violet-700 dark:text-violet-400 uppercase tracking-wider">EQUITY</td>
                </tr>
                {data.balanceSheet.equity.filter(l => l.totalBeforeElim !== 0 || l.consolidatedAmount !== 0).map((l, i) => (
                  <AppTr key={i}>
                    <AppTd><span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">{l.accountName}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px]">{fmt(l.parentAmount)}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-violet-600">{fmt(l.totalBeforeElim - l.parentAmount)}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-rose-500">{l.eliminations !== 0 ? `(${fmt(l.eliminations)})` : '—'}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-slate-400">{l.nciAllocation !== 0 ? fmt(l.nciAllocation) : '—'}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] font-bold text-slate-800 dark:text-slate-100">{fmt(l.consolidatedAmount)}</span></AppTd>
                  </AppTr>
                ))}
                {/* NCI row */}
                {data.balanceSheet.nci !== 0 && (
                  <AppTr>
                    <AppTd><span className="text-[11px] font-bold text-violet-600 dark:text-violet-400">Non-Controlling Interests (NCI)</span></AppTd>
                    <AppTd align="right"><span className="text-[11px] text-slate-400">—</span></AppTd>
                    <AppTd align="right"><span className="text-[11px] text-slate-400">—</span></AppTd>
                    <AppTd align="right"><span className="text-[11px] text-slate-400">—</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] font-bold text-violet-600">{fmt(data.balanceSheet.nci)}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] font-bold text-violet-600">{fmt(data.balanceSheet.nci)}</span></AppTd>
                  </AppTr>
                )}
                <tr className="bg-violet-50 dark:bg-violet-950/20 border-t-2 border-violet-200 dark:border-violet-800">
                  <td colSpan={5} className="px-4 py-2 text-[11px] font-black text-violet-700 dark:text-violet-400">TOTAL LIABILITIES & EQUITY</td>
                  <td className="px-4 py-2 text-right text-[13px] font-black tabular-nums text-violet-700 dark:text-violet-400 underline decoration-double">{fmt(data.balanceSheet.totalLiabAndEquity)}</td>
                </tr>
              </tbody>
            </AppTable>
          </div>

          {/* Consolidated Income Statement */}
          <div className="ovds-widget-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Consolidated Statement of Profit and Loss
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Period: {data.period}</p>
            </div>
            <AppTable>
              <thead><tr>
                <AppTh>Account</AppTh>
                <AppTh align="right">Parent</AppTh>
                <AppTh align="right">Subsidiaries</AppTh>
                <AppTh align="right">Eliminations</AppTh>
                <AppTh align="right">Consolidated</AppTh>
              </tr></thead>
              <tbody>
                <tr className="bg-[var(--pro-azure-50)]/50 dark:bg-green-950/10">
                  <td colSpan={5} className="px-4 py-2 text-[10px] font-black text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)] uppercase tracking-wider">REVENUE</td>
                </tr>
                {data.incomeStatement.revenue.filter(l => l.consolidatedAmount !== 0).map((l, i) => (
                  <AppTr key={i}>
                    <AppTd><span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">{l.accountName}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px]">{fmt(l.parentAmount)}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-violet-600">{fmt(l.totalBeforeElim - l.parentAmount)}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-rose-500">{l.eliminations !== 0 ? `(${fmt(l.eliminations)})` : '—'}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] font-bold text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)]">{fmt(l.consolidatedAmount)}</span></AppTd>
                  </AppTr>
                ))}
                <tr className="bg-[var(--pro-azure-50)] dark:bg-green-950/20 border-t border-[var(--pro-azure-100)]">
                  <td colSpan={4} className="px-4 py-2 text-[11px] font-black text-[var(--pro-azure-dark)]">TOTAL REVENUE</td>
                  <td className="px-4 py-2 text-right text-[12px] font-black tabular-nums text-[var(--pro-azure-dark)]">{fmt(data.incomeStatement.totalRevenue)}</td>
                </tr>

                <tr className="bg-rose-50/50 dark:bg-rose-950/10">
                  <td colSpan={5} className="px-4 py-2 text-[10px] font-black text-rose-700 dark:text-rose-400 uppercase tracking-wider">EXPENSES</td>
                </tr>
                {data.incomeStatement.expenses.filter(l => l.consolidatedAmount !== 0).map((l, i) => (
                  <AppTr key={i}>
                    <AppTd><span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">{l.accountName}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px]">{fmt(l.parentAmount)}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-violet-600">{fmt(l.totalBeforeElim - l.parentAmount)}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] text-rose-500">{l.eliminations !== 0 ? `(${fmt(l.eliminations)})` : '—'}</span></AppTd>
                    <AppTd align="right"><span className="tabular-nums text-[11px] font-bold text-rose-700 dark:text-rose-400">{fmt(l.consolidatedAmount)}</span></AppTd>
                  </AppTr>
                ))}
                <tr className="bg-rose-50 dark:bg-rose-950/20 border-t border-rose-200">
                  <td colSpan={4} className="px-4 py-2 text-[11px] font-black text-rose-700">TOTAL EXPENSES</td>
                  <td className="px-4 py-2 text-right text-[12px] font-black tabular-nums text-rose-700">{fmt(data.incomeStatement.totalExpenses)}</td>
                </tr>

                {/* Net profit attribution */}
                <tr className="bg-white dark:bg-slate-800/80 border-t-2 border-slate-200">
                  <td colSpan={4} className="px-4 py-2.5 text-[12px] font-black text-slate-800 dark:text-white">GROUP NET PROFIT</td>
                  <td className="px-4 py-2.5 text-right text-[14px] font-black tabular-nums underline decoration-double text-slate-800 dark:text-white">
                    {fmt(data.incomeStatement.groupNetProfit)}
                  </td>
                </tr>
                {data.balanceSheet.nci !== 0 && (
                  <>
                    <AppTr>
                      <AppTd><span className="text-[11px] text-violet-600 dark:text-violet-400 font-semibold pl-4">Attributable to NCI</span></AppTd>
                      <AppTd>{''}</AppTd><AppTd>{''}</AppTd><AppTd>{''}</AppTd>
                      <AppTd align="right"><span className="tabular-nums text-[11px] font-bold text-violet-600">{fmt(data.incomeStatement.nciShareOfProfit)}</span></AppTd>
                    </AppTr>
                    <AppTr>
                      <AppTd><span className="text-[11px] text-slate-700 dark:text-slate-300 font-semibold pl-4">Attributable to Parent shareholders</span></AppTd>
                      <AppTd>{''}</AppTd><AppTd>{''}</AppTd><AppTd>{''}</AppTd>
                      <AppTd align="right"><span className="tabular-nums text-[11px] font-black text-slate-800 dark:text-white">{fmt(data.incomeStatement.parentShareOfProfit)}</span></AppTd>
                    </AppTr>
                  </>
                )}
              </tbody>
            </AppTable>
          </div>

          {/* IFRS 10 Disclosure Notes */}
          <div className="ovds-widget-card p-5">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
              <BookOpen size={13} className="text-violet-500" />
              IFRS 10 Disclosure Notes
            </p>
            <div className="space-y-2">
              {data?.disclosures?.map((note, i) => (
                <div key={i} className="flex items-start gap-2.5 text-[11px] text-slate-600 dark:text-slate-400">
                  <span className="w-4 h-4 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 text-[9px] font-black flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                  <p className="leading-relaxed">{typeof note === 'object' && note !== null ? JSON.stringify(note) : String(note)}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[10px] text-slate-400 text-right">{data.ifrsReference}</p>
        </div>
      )}
    </div>
  );
};

// -- IAS 1 — Statement of Changes in Equity Tab -------------------------------

export default ConsolidationTab;
