/* eslint-disable */
// Extracted from Reports.tsx — ArAgingTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { AppTable, AppTd, AppTh, AppTr, Btn, CheckCircle, Database } from './shared-imports';
import { Clock, Download, Input, RefreshCw, Shield, formatReportCurrency, postEclProvision, runDunning, toast, useApAgingFull, useArAgingFull } from './shared-imports';

const ArAgingTab: React.FC<{ currency: string; companyId?: string }> = ({ currency, companyId }) => {
  const [asOf, setAsOf]     = React.useState(new Date().toISOString().slice(0, 10));
  const [view, setView]     = React.useState<'AR' | 'AP'>('AR');
  const [runningDunning, setRunningDunning] = React.useState(false);
  const [postingEcl, setPostingEcl]         = React.useState(false);
  const [dunningResult, setDunningResult]   = React.useState<any>(null);

  const { data: arData, loading: arLoading, refetch: refetchAR } = useArAgingFull(companyId, asOf);
  const { data: apData, loading: apLoading, refetch: refetchAP } = useApAgingFull(companyId, asOf);
  const fmt = (n: number) => formatReportCurrency(n, currency);
  const data    = view === 'AR' ? arData : apData;
  const loading = view === 'AR' ? arLoading : apLoading;

  const handleDunning = async (dryRun: boolean) => {
    setRunningDunning(true);
    setDunningResult(null);
    try {
      const result = await runDunning(companyId, dryRun);
      setDunningResult({ ...result, dryRun });
      toast.success(dryRun
        ? `Preview: ${result.processed} invoices would be processed`
        : `Dunning: ${result.emailed} emails sent, ${result.escalated} escalated`);
    } catch { toast.error('Failed to run dunning'); }
    finally { setRunningDunning(false); }
  };

  const handlePostEcl = async () => {
    setPostingEcl(true);
    try {
      const result = await postEclProvision(companyId, asOf);
      toast.success(result.posted
        ? `ECL provision posted: ${currency} ${result.amount?.toFixed(2)}`
        : 'No ECL provision to post');
    } catch { toast.error('Failed to post ECL provision'); }
    finally { setPostingEcl(false); }
  };

  const STAGE_COLORS = [
    'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)]',
    'bg-amber-50 text-amber-700 border-amber-200',
    'bg-rose-50 text-rose-700 border-rose-200',
  ];

  const exportCSV = () => {
    if (!data) return;
    const rows = [
      'Bucket,Stage,Count,Gross Amount,ECL Rate,ECL Provision',
      ...data.buckets.map(b => `"${b.label}",${b.stage},${b.count},${b.grossAmount},${b.eclRate},${b.eclProvision}`),
    ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows], { type: 'text/csv' }));
    a.download = `${view.toLowerCase()}-aging-${asOf}.csv`; a.click();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Clock size={16} className="text-amber-500" />
            {view === 'AR' ? 'AR Aging — IFRS 9 ECL Provisions' : 'AP Aging — Cash Flow Planning'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {view === 'AR'
              ? 'Accounts Receivable aging with IFRS 9 simplified ECL provision matrix (3 stages)'
              : 'Accounts Payable aging by vendor for liquidity management'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex rounded-xl border border-slate-200 overflow-hidden">
            {(['AR', 'AP'] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`px-3 py-1.5 text-xs font-bold transition-colors ${view === v ? 'bg-[var(--pro-azure)] text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>
                {v} Aging
              </button>
            ))}
          </div>
          <span className="ovds-caption">As of:</span>
          <Input type="date" value={asOf} onChange={e => setAsOf(e.target.value)} className="w-36 text-xs" />
          <Btn variant="secondary" size="sm" onClick={view === 'AR' ? refetchAR : refetchAP} icon={<RefreshCw size={11} />}>Refresh</Btn>
          <Btn variant="secondary" size="sm" onClick={exportCSV} icon={<Download size={11} />}>CSV</Btn>
        </div>
      </div>

      {/* Action bar — AR only */}
      {view === 'AR' && (
        <div className="flex items-center gap-2 flex-wrap p-4 bg-white dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
            <Shield size={13} className="text-[var(--pro-azure)]" /> Automation:
          </span>
          <Btn variant="secondary" size="sm" onClick={() => handleDunning(true)} disabled={runningDunning}>
            {runningDunning ? 'Running…' : 'Preview Dunning'}
          </Btn>
          <Btn variant="primary" size="sm" onClick={() => handleDunning(false)} disabled={runningDunning}>
            {runningDunning ? 'Running…' : 'Run Dunning'}
          </Btn>
          <Btn variant="secondary" size="sm" onClick={handlePostEcl} disabled={postingEcl} icon={<Database size={11} />}>
            {postingEcl ? 'Posting…' : 'Post ECL Provision'}
          </Btn>
          {arData?.collectionRate !== undefined && (
            <span className="ml-auto text-xs font-semibold text-slate-500">
              Collection Rate: <span className={`font-black ${arData.collectionRate >= 80 ? 'text-[var(--pro-azure)]' : arData.collectionRate >= 60 ? 'text-amber-600' : 'text-rose-600'}`}>{arData.collectionRate?.toFixed(1)}%</span>
            </span>
          )}
        </div>
      )}

      {/* Dunning result */}
      {dunningResult && (
        <div className={`p-4 rounded-xl border flex items-start gap-3 ${dunningResult.dryRun ? 'bg-sky-50 border-sky-200' : 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)]'}`}>
          <CheckCircle size={15} className={`shrink-0 mt-0.5 ${dunningResult.dryRun ? 'text-sky-500' : 'text-[var(--pro-azure)]'}`} />
          <div>
            <p className="text-xs font-bold text-slate-800">{dunningResult.dryRun ? 'Dunning Preview' : 'Dunning Completed'}</p>
            <p className="text-[11px] text-slate-600">
              {dunningResult.processed} processed · {dunningResult.emailed} emails {dunningResult.dryRun ? 'would be' : ''} sent · {dunningResult.escalated} escalated
            </p>
            {dunningResult.errors.length > 0 && (
              <p className="text-[10px] text-rose-600 mt-1">{dunningResult.errors[0]}</p>
            )}
          </div>
        </div>
      )}

      {/* Summary KPIs */}
      {(() => {
        const kpiCells = view === 'AR' ? [
          { label: 'Gross Receivables',   value: data?.totalGross ?? 0,   color: 'text-slate-800', isNum: false, suffix: '' },
          { label: 'Total ECL Provision', value: data?.totalEcl ?? 0,    color: 'text-rose-600',  isNum: false, suffix: '' },
          { label: 'Net Carrying Amount', value: data?.netCarrying ?? 0, color: 'text-[var(--pro-azure-dark)]', isNum: false, suffix: '' },
          { label: 'Collection Rate',     value: arData?.collectionRate ?? 0, suffix: '%', color: (arData?.collectionRate ?? 0) >= 80 ? 'text-[var(--pro-azure)]' : 'text-amber-600', isNum: false },
        ] : [
          { label: 'Total Payables',    value: data?.totalGross ?? 0,   color: 'text-rose-600',   isNum: false, suffix: '' },
          { label: 'Current (not due)', value: data?.buckets?.find(b => b.label.includes('not yet'))?.grossAmount ?? 0, color: 'text-[var(--pro-azure)]', isNum: false, suffix: '' },
          { label: 'Overdue',           value: (data?.totalGross ?? 0) - (data?.buckets?.find(b => b.label.includes('not yet'))?.grossAmount ?? 0), color: 'text-amber-600', isNum: false, suffix: '' },
          { label: 'Vendors',           value: data?.buckets?.reduce((s, b) => s + b.count, 0) ?? 0, isNum: true, color: 'text-slate-700', suffix: '' },
        ];
        return (
          <div className="ovds-grid-layout cols-4">
            {kpiCells.map((c, i) => (
              <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">{c.label}</p>
                {loading
                  ? <div className="h-7 w-24 bg-slate-200 rounded animate-pulse" />
                  : <p className={`text-xl font-bold tabular-nums ${c.color}`}>{c.suffix ? `${(c.value as number).toFixed(1)}${c.suffix}` : c.isNum ? c.value : fmt(c.value as number)}</p>
                }
              </div>
            ))}
          </div>
        );
      })()}

      {/* Aging buckets table */}
      <AppTable>
        <thead><tr>
          <AppTh>Aging Bucket</AppTh>
          {view === 'AR' && <AppTh>Stage</AppTh>}
          <AppTh align="right">Count</AppTh>
          <AppTh align="right">Gross Amount</AppTh>
          {view === 'AR' && <>
            <AppTh align="right">ECL Rate</AppTh>
            <AppTh align="right">ECL Provision</AppTh>
          </>}
        </tr></thead>
        <tbody>
          {loading ? (
            Array.from({ length: 7 }).map((_, i) => (
              <tr key={i}>{Array.from({ length: view === 'AR' ? 6 : 3 }).map((_, j) => (
                <td key={j} className="px-4 py-3"><div className="h-4 bg-slate-100 rounded animate-pulse" /></td>
              ))}</tr>
            ))
          ) : !data || (data.buckets ?? []).every(b => b.count === 0) ? (
            <tr><td colSpan={6} className="py-10 text-center text-sm text-slate-400">No outstanding {view === 'AR' ? 'receivables' : 'payables'} found</td></tr>
          ) : (data.buckets ?? []).filter(b => b.count > 0 || b.grossAmount > 0).map(b => (
            <AppTr key={b.label}>
              <AppTd><span className="text-[12px] font-semibold text-slate-800 dark:text-slate-100">{b.label}</span></AppTd>
              {view === 'AR' && (
                <AppTd><span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STAGE_COLORS[b.stage === 'OVERDUE' ? 2 : 0]}`}>Stage {b.stage}</span></AppTd>
              )}
              <AppTd align="right"><span className="tabular-nums text-[11px]">{b.count}</span></AppTd>
              <AppTd align="right"><span className={`tabular-nums text-[11px] font-bold ${b.grossAmount > 0 ? 'text-slate-800' : 'text-slate-400'}`}>{fmt(b.grossAmount)}</span></AppTd>
              {view === 'AR' && <>
                <AppTd align="right"><span className="tabular-nums text-[11px] text-slate-500">{((b.eclRate ?? 0) * 100).toFixed(1)}%</span></AppTd>
                <AppTd align="right"><span className={`tabular-nums text-[11px] font-bold ${(b.eclProvision ?? 0) > 0 ? 'text-rose-600' : 'text-slate-400'}`}>{fmt(b.eclProvision ?? 0)}</span></AppTd>
              </>}
            </AppTr>
          ))}
          {view === 'AR' && data && data.totalGross > 0 && (
            <tr className="bg-white dark:bg-slate-800/80 border-t-2 border-slate-200 font-bold">
              <td className="px-4 py-3 font-black text-slate-800 dark:text-white" colSpan={3}>TOTALS</td>
              <AppTd align="right"><span className="font-black tabular-nums">{fmt(data?.totalGross ?? 0)}</span></AppTd>
              <AppTd align="right"><span className="font-black tabular-nums text-slate-500">—</span></AppTd>
              <AppTd align="right"><span className="font-black tabular-nums text-rose-700 underline decoration-double">{fmt(data?.totalEcl ?? 0)}</span></AppTd>
            </tr>
          )}
        </tbody>
      </AppTable>

      {/* ECL journal entry suggestion */}
      {view === 'AR' && (data?.totalEcl ?? 0) > 0 && (
        <div className="p-4 bg-violet-50 dark:bg-violet-900/10 border border-violet-200 dark:border-violet-800 rounded-xl">
          <p className="text-[11px] font-bold text-violet-700 dark:text-violet-400 mb-2">Suggested IFRS 9 ECL Provision Journal Entry</p>
          <div className="space-y-1 font-mono text-[11px]">
            <div className="flex justify-between"><span className="text-slate-600">Dr Impairment Loss on Trade Receivables (P&L)</span><span className="font-bold text-rose-600">{fmt(data?.totalEcl ?? 0)}</span></div>
            <div className="flex justify-between pl-6"><span className="text-slate-600">Cr Allowance for Doubtful Debts (BS contra)</span><span className="font-bold text-[var(--pro-azure)]">{fmt(data?.totalEcl ?? 0)}</span></div>
          </div>
        </div>
      )}
      <p className="text-[10px] text-slate-400 text-right">{data?.ifrsReference ?? 'IFRS 9.5.5 — ECL Simplified Approach'}</p>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// Approval Workflow Tab
// ══════════════════════════════════════════════════════════════════════════════

export default ArAgingTab;
