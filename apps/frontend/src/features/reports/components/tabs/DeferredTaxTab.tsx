/* eslint-disable */
// Extracted from Reports.tsx — DeferredTaxTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { AlertCircle, AppTable, AppTd, AppTh, AppTr, Btn, CheckCircle, Database, Download, Input, RefreshCw, formatReportCurrency, postDeferredTaxEntry, toast, useDeferredTax } from './shared-imports';

const DeferredTaxTab: React.FC<{ currency: string; companyId?: string }> = ({ currency, companyId }) => {
  const [asOf, setAsOf] = React.useState(new Date().toISOString().slice(0, 10));
  const [posting, setPosting] = React.useState(false);
  const { data, loading, refetch } = useDeferredTax(companyId, asOf);
  const fmt = (n: number) => formatReportCurrency(n, currency);

  const handlePost = async () => {
    setPosting(true);
    try {
      const result = await postDeferredTaxEntry(companyId, asOf);
      toast.success(result.posted
        ? `IAS 12 entry posted: ${currency} ${result.amount?.toFixed(2)}`
        : 'No deferred tax entry to post (zero balance)');
    } catch { toast.error('Failed to post deferred tax entry'); }
    finally { setPosting(false); }
  };

  const exportCSV = () => {
    if (!data) return;
    const rows = [
      'Source,Type,Carrying Amount,Tax Base,Difference,DTA/DTL,Deferred Tax,Notes',
      ...data.differences.map(d =>
        `"${d.source}","${d.type}",${d.carryingAmount},${d.taxBase},${d.difference},"${d.deferredTaxType}",${d.deferredTax},"${d.notes ?? ''}"`
      ),
    ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows], { type: 'text/csv' }));
    a.download = `deferred-tax-${asOf}.csv`; a.click();
  };

  const dtaBg  = 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)] dark:bg-green-950/20 dark:border-green-800';
  const dtlBg  = 'bg-rose-50 border-rose-200 dark:bg-rose-950/20 dark:border-rose-800';
  const netBg  = data?.netPosition === 'NET_DTA' ? dtaBg : data?.netPosition === 'NET_DTL' ? dtlBg : 'bg-white border-slate-200';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Database size={16} className="text-violet-500" />
            IAS 12 — Deferred Tax Position
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Temporary differences between IFRS carrying amounts and Ethiopian tax bases (BIT 30%)
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="ovds-caption">As of:</span>
          <Input type="date" value={asOf} onChange={e => setAsOf(e.target.value)} className="w-36 text-xs" />
          <Btn variant="secondary" size="sm" onClick={refetch} icon={<RefreshCw size={11} />}>Refresh</Btn>
          <Btn variant="secondary" size="sm" onClick={exportCSV} icon={<Download size={11} />}>CSV</Btn>
          <Btn variant="primary" size="sm" onClick={handlePost} disabled={posting || !data?.journalEntry}>
            {posting ? 'Posting…' : 'Post GL Entry'}
          </Btn>
        </div>
      </div>

      {/* KPI strip */}
      <div className="ovds-grid-layout cols-4">
        {[
          { label: 'Deferred Tax Assets',     value: data?.totalDta ?? 0,          color: 'text-[var(--pro-azure)]', bg: dtaBg },
          { label: 'Deferred Tax Liabilities', value: data?.totalDtl ?? 0,         color: 'text-rose-600',    bg: dtlBg },
          { label: 'Net Position',             value: Math.abs(data?.netDeferredTax ?? 0), color: data?.netPosition === 'NET_DTA' ? 'text-[var(--pro-azure-dark)]' : data?.netPosition === 'NET_DTL' ? 'text-rose-700' : 'text-slate-700', bg: netBg },
          { label: 'DTA Recognition',          value: data?.recognitionAssessment?.profitabilityScore ?? 0, suffix: '%', color: (data?.recognitionAssessment?.profitabilityScore ?? 0) >= 60 ? 'text-[var(--pro-azure)]' : 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
        ].map((c, i) => (
          <div key={i} className={`rounded-xl border p-4 ${c.bg}`}>
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">{c.label}</p>
            {loading ? <div className="h-7 w-24 bg-slate-200 rounded animate-pulse" /> : (
              <p className={`text-xl font-bold tabular-nums ${c.color}`}>
                {c.suffix ? `${c.value}${c.suffix}` : fmt(c.value)}
                {i === 2 && data?.netPosition !== 'ZERO' && (
                  <span className="text-xs font-normal ml-1">{data?.netPosition === 'NET_DTA' ? '(DTA)' : '(DTL)'}</span>
                )}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Recognition assessment */}
      {data?.recognitionAssessment && (
        <div className={`p-4 rounded-xl border flex items-start gap-3 ${data.recognitionAssessment.dtaRecognisable ? 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)]' : 'bg-amber-50 border-amber-200'}`}>
          {data.recognitionAssessment.dtaRecognisable
            ? <CheckCircle size={15} className="text-[var(--pro-azure)] shrink-0 mt-0.5" />
            : <AlertCircle size={15} className="text-amber-600 shrink-0 mt-0.5" />
          }
          <div>
            <p className="text-xs font-bold text-slate-800 mb-0.5">IAS 12.35 — DTA Recognition Assessment</p>
            <p className="text-[11px] text-slate-600">{data.recognitionAssessment.rationale}</p>
          </div>
        </div>
      )}

      {/* Temporary differences table */}
      <AppTable>
        <thead><tr>
          <AppTh>Source of Difference</AppTh>
          <AppTh>Type</AppTh>
          <AppTh align="right">Carrying Amount</AppTh>
          <AppTh align="right">Tax Base</AppTh>
          <AppTh align="right">Difference</AppTh>
          <AppTh align="right">DTA / DTL</AppTh>
          <AppTh align="right">Deferred Tax (30%)</AppTh>
        </tr></thead>
        <tbody>
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}>{Array.from({ length: 7 }).map((_, j) => (
                <td key={j} className="px-4 py-3"><div className="h-4 bg-slate-100 rounded animate-pulse" /></td>
              ))}</tr>
            ))
          ) : !data || data.differences.length === 0 ? (
            <tr><td colSpan={7} className="py-10 text-center text-sm text-slate-400">No temporary differences found. Chart of accounts may need setup.</td></tr>
          ) : data.differences.map((d, i) => (
            <AppTr key={i}>
              <AppTd>
                <div>
                  <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-100">{d.source}</p>
                  {d.notes && <p className="text-[10px] text-slate-400 mt-0.5 max-w-xs truncate">{d.notes}</p>}
                </div>
              </AppTd>
              <AppTd>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${d.type === 'TAXABLE' ? 'bg-rose-50 text-rose-600 border-rose-200' : 'bg-[var(--pro-azure-50)] text-[var(--pro-azure)] border-[var(--pro-azure-100)]'}`}>
                  {d.type}
                </span>
              </AppTd>
              <AppTd align="right"><span className="tabular-nums text-[11px]">{fmt(d.carryingAmount)}</span></AppTd>
              <AppTd align="right"><span className="tabular-nums text-[11px]">{fmt(d.taxBase)}</span></AppTd>
              <AppTd align="right"><span className={`tabular-nums text-[11px] font-bold ${d.difference > 0 ? 'text-rose-600' : 'text-[var(--pro-azure)]'}`}>{fmt(d.difference)}</span></AppTd>
              <AppTd align="right">
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${d.deferredTaxType === 'DTL' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border border-[var(--pro-azure-100)]'}`}>
                  {d.deferredTaxType}
                </span>
              </AppTd>
              <AppTd align="right"><span className={`tabular-nums text-[11px] font-bold ${d.deferredTaxType === 'DTL' ? 'text-rose-600' : 'text-[var(--pro-azure)]'}`}>{fmt(d.deferredTax)}</span></AppTd>
            </AppTr>
          ))}
          {data && data.differences.length > 0 && (
            <tr className="bg-white dark:bg-slate-800/80 border-t-2 border-slate-200 font-bold">
              <td className="px-4 py-3 font-black text-slate-800 dark:text-white" colSpan={5}>NET DEFERRED TAX POSITION</td>
              <AppTd align="right"><span className={`text-[11px] font-black px-2 py-0.5 rounded ${data.netPosition === 'NET_DTA' ? 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)]' : data.netPosition === 'NET_DTL' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>{data.netPosition}</span></AppTd>
              <AppTd align="right"><span className={`tabular-nums font-black text-[13px] underline decoration-double ${data.netDeferredTax > 0 ? 'text-[var(--pro-azure-dark)]' : data.netDeferredTax < 0 ? 'text-rose-700' : 'text-slate-500'}`}>{fmt(Math.abs(data.netDeferredTax))}</span></AppTd>
            </tr>
          )}
        </tbody>
      </AppTable>

      {/* Suggested journal entry */}
      {data?.journalEntry && (
        <div className="p-4 bg-violet-50 dark:bg-violet-900/10 border border-violet-200 dark:border-violet-800 rounded-xl">
          <p className="text-[11px] font-bold text-violet-700 dark:text-violet-400 mb-2">Suggested Period-End Journal Entry (IAS 12)</p>
          <div className="space-y-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-600">Dr {data.journalEntry.debitAccount}</span>
              <span className="font-bold text-rose-600">{fmt(data.journalEntry.amount)}</span>
            </div>
            <div className="flex justify-between pl-6">
              <span className="text-slate-600">Cr {data.journalEntry.creditAccount}</span>
              <span className="font-bold text-[var(--pro-azure)]">{fmt(data.journalEntry.amount)}</span>
            </div>
          </div>
          <p className="text-[10px] text-slate-400 mt-2">{data.journalEntry.description}</p>
        </div>
      )}
      <p className="text-[10px] text-slate-400 text-right">{data?.ifrsReference ?? 'IAS 12 — Income Taxes (IASB)'}</p>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// IFRS 15 — Revenue Recognition Tab
// ══════════════════════════════════════════════════════════════════════════════

export default DeferredTaxTab;
