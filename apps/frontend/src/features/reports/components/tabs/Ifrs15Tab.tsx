/* eslint-disable */
// Extracted from Reports.tsx — Ifrs15Tab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { AlertCircle, AlertTriangle, BookOpen, Btn, CheckCircle, FileText, Input, RefreshCw, TrendingUp, formatReportCurrency, useIfrs15ComplianceCheck, useIfrs15Schedule } from './shared-imports';

const Ifrs15Tab: React.FC<{ currency: string; companyId?: string }> = ({ currency, companyId }) => {
  const [asOf, setAsOf] = React.useState(new Date().toISOString().slice(0, 10));
  const { data: schedule, loading: schedLoading, refetch } = useIfrs15Schedule(companyId, asOf);
  const { data: compliance, loading: compLoading } = useIfrs15ComplianceCheck(companyId);
  const fmt = (n: number) => formatReportCurrency(n, currency);

  const RECOG_COLORS: Record<string, string> = {
    POINT_IN_TIME: 'bg-sky-50 text-sky-700 border-sky-200',
    OVER_TIME_COST: 'bg-violet-50 text-violet-700 border-violet-200',
    OVER_TIME_OUTPUT: 'bg-amber-50 text-amber-700 border-amber-200',
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <FileText size={16} className="text-amber-500" />
            IFRS 15 — Revenue from Contracts with Customers
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">5-step recognition model · Contract assets/liabilities · Performance obligations</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="ovds-caption">As of:</span>
          <Input type="date" value={asOf} onChange={e => setAsOf(e.target.value)} className="w-36 text-xs" />
          <Btn variant="secondary" size="sm" onClick={refetch} icon={<RefreshCw size={11} />}>Refresh</Btn>
        </div>
      </div>

      {/* IFRS 15 compliance check banner */}
      {!compLoading && compliance && (
        <div className={`p-4 rounded-xl border flex items-start gap-3 ${compliance.overallCompliant ? 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)]' : 'bg-amber-50 border-amber-200'}`}>
          {compliance.overallCompliant
            ? <CheckCircle size={15} className="text-[var(--pro-azure)] shrink-0 mt-0.5" />
            : <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
          }
          <div className="flex-1">
            <p className="text-xs font-bold text-slate-800 mb-0.5">
              IFRS 15 Bulk Compliance — {compliance.compliant}/{compliance.total} contracts compliant
            </p>
            {!compliance.overallCompliant && compliance.issues.slice(0, 3).map(issue => (
              <p key={issue.invoiceId} className="text-[10px] text-amber-700 dark:text-amber-400">
                · {issue.invoiceNumber}: {issue.issues?.[0]}
              </p>
            ))}
          </div>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${compliance.overallCompliant ? 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)]' : 'bg-amber-100 text-amber-700 border-amber-200'}`}>
            {compliance.nonCompliant} issues
          </span>
        </div>
      )}

      {/* Revenue schedule KPIs */}
      <div className="ovds-grid-layout cols-4">
        {[
          { label: 'Total Contract Revenue',  value: schedule?.totalContractRevenue ?? 0,  color: 'text-slate-800' },
          { label: 'Recognised to Date',      value: schedule?.recognisedToDate ?? 0,       color: 'text-[var(--pro-azure)]' },
          { label: 'Deferred Revenue',        value: schedule?.deferredRevenue ?? 0,        color: 'text-amber-600' },
          { label: 'Contract Liabilities',    value: schedule?.contractLiabilities ?? 0,   color: 'text-rose-600' },
        ].map((c, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">{c.label}</p>
            {schedLoading ? <div className="h-7 w-24 bg-slate-200 rounded animate-pulse" />
              : <p className={`text-xl font-bold tabular-nums ${c.color}`}>{fmt(c.value)}</p>
            }
          </div>
        ))}
      </div>

      {/* Overdue performance obligations alert */}
      {(schedule?.overduePerformance ?? 0) > 0 && (
        <div className="p-4 bg-rose-50 dark:bg-rose-900/10 border border-rose-200 dark:border-rose-800 rounded-xl flex items-center gap-3">
          <AlertCircle size={15} className="text-rose-500 shrink-0" />
          <div>
            <p className="text-xs font-bold text-rose-700">Overdue Performance Obligations: {fmt(schedule!.overduePerformance)}</p>
            <p className="text-[11px] text-rose-600">These contracts have passed their due date without revenue being recognised. Review and update under IFRS 15.38.</p>
          </div>
        </div>
      )}

      {/* Monthly recognition schedule */}
      {schedule && schedule.scheduleByMonth.length > 0 && (
        <div className="ovds-widget-card p-5">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
            <TrendingUp size={14} className="text-[var(--pro-azure)]" />
            Revenue Recognition Schedule — YTD
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {schedule.scheduleByMonth.map(m => (
              <div key={m.month} className="bg-white dark:bg-slate-800 rounded-xl p-3 text-center">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1">{m.month}</p>
                <p className="text-sm font-black tabular-nums text-[var(--pro-azure)]">{fmt(m.amount)}</p>
                <p className="text-[9px] text-slate-400 mt-0.5">{m.invoices} inv</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5-step IFRS 15 reference */}
      <div className="ovds-widget-card p-5">
        <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
          <BookOpen size={14} className="text-violet-500" />
          IFRS 15 — 5-Step Revenue Recognition Model
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {[
            { step: 1, label: 'Identify Contract', ref: 'IFRS 15.9', desc: 'Approval, commercial substance, collectability probable' },
            { step: 2, label: 'Identify POs', ref: 'IFRS 15.22', desc: 'Distinct goods or services in the contract' },
            { step: 3, label: 'Transaction Price', ref: 'IFRS 15.47', desc: 'Fixed + variable consideration, constraint (15.56)' },
            { step: 4, label: 'Allocate Price', ref: 'IFRS 15.74', desc: 'Relative standalone selling prices per PO' },
            { step: 5, label: 'Recognise Revenue', ref: 'IFRS 15.31', desc: 'Point-in-time or over-time as PO is satisfied' },
          ].map(s => (
            <div key={s.step} className="bg-violet-50 dark:bg-violet-950/20 border border-violet-100 dark:border-violet-800 rounded-xl p-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="w-5 h-5 rounded-full bg-violet-600 text-white text-[10px] font-black flex items-center justify-center shrink-0">{s.step}</span>
                <p className="text-[11px] font-bold text-violet-700 dark:text-violet-400">{s.label}</p>
              </div>
              <p className="text-[9px] font-mono text-violet-400 mb-1">{s.ref}</p>
              <p className="text-[10px] text-slate-500 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
        <p className="text-[10px] text-slate-400 mt-3 text-right">{schedule?.ifrsReference ?? 'IFRS 15 — Revenue from Contracts with Customers (IASB)'}</p>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// AR/AP Aging + Dunning Tab
// ══════════════════════════════════════════════════════════════════════════════

export default Ifrs15Tab;
