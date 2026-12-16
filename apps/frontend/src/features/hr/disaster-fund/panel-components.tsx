/* eslint-disable */
// Extracted from DisasterFund.tsx — AuditDrawer, DetailPanel, DrillDownModal
import toast from 'react-hot-toast';
import api from '../../../services/api';
import type { Contribution, DrillDown, FundCategory } from './types-and-constants';
import { Building2, CheckCircle2, Eye, History, Printer, X } from 'lucide-react';
import { CATEGORY_DESCS, CATEGORY_LABELS, NotesPanel, STATUS_CLS, fmt } from './disaster-fund-components';
import { useEffect, useState } from 'react';

export const DetailPanel: React.FC<{
  contribution: Contribution;
  onClose: () => void;
  onRemit: (id: string) => void;
  onReceipt: (id: string) => void;
  onAudit: (id: string, label: string) => void;
  onRecordRemittance: (c: Contribution) => void;
}> = ({
  contribution: c,
  onClose,
  onRemit,
  onReceipt,
  onAudit,
  onRecordRemittance }) => {
  const effectiveRate =
    c.baseAmount > 0 ? ((c.levyAmount / c.baseAmount) * 100).toFixed(2) : null;
const daysLeft = c.dueDate
    ? Math.ceil((new Date(c.dueDate).getTime() - Date.now()) / 86400000)
    : null;
return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-sm bg-white border-l border-slate-200 h-full flex flex-col shadow-2xl overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <Eye size={16} className="text-[var(--pro-azure)]" />
            <h3 className="text-sm font-semibold text-slate-900">
              Contribution Detail
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-5 space-y-5">
          <div className="flex items-center justify-between">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold border ${STATUS_CLS[c.status]}`}
            >
              {c.status}
            </span>
            <div className="flex items-center gap-2">
              {daysLeft !== null && c.status !== 'REMITTED' && (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${daysLeft < 0 ? 'bg-rose-50 text-rose-600' : daysLeft <= 7 ? 'bg-amber-500/15 text-amber-600' : 'bg-slate-200 text-slate-500'}`}
                >
                  {daysLeft < 0
                    ? `${Math.abs(daysLeft)}d overdue`
                    : daysLeft === 0
                      ? 'due today'
                      : `${daysLeft}d left`}
                </span>
              )}
              <span className="ovds-caption">
                {new Date(c.createdAt).toLocaleString()}
              </span>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-100 p-4 border border-slate-200">
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">
              Category
            </p>
            <p className="text-sm font-bold text-slate-900">
              {CATEGORY_LABELS[c.category]}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {CATEGORY_DESCS[c.category]}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div
              className="bg-white rounded-xl border border-slate-100 p-3 border border-slate-200 group cursor-pointer"
              onClick={() => {
                navigator.clipboard?.writeText(String(c.baseAmount));
toast.success('Copied!', { duration: 800 });
              }}
            >
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">
                Base Amount
              </p>
              <p className="text-sm font-mono font-bold text-slate-700">
                ETB {fmt(c.baseAmount)}
              </p>
              <p className="text-[9px] text-slate-400 mt-0.5 group-hover:text-slate-400 transition-colors">
                click to copy
              </p>
            </div>
            <div
              className="bg-[var(--pro-azure-50)] rounded-xl p-3 border border-[var(--pro-azure-100)] group cursor-pointer"
              onClick={() => {
                navigator.clipboard?.writeText(String(c.levyAmount));
toast.success('Copied!', { duration: 800 });
              }}
            >
              <p className="text-[10px] font-bold text-[var(--pro-azure)]/70 uppercase tracking-wider mb-1">
                Levy Amount
              </p>
              <p className="text-sm font-mono font-bold text-[var(--pro-azure)]">
                ETB {fmt(c.levyAmount)}
              </p>
              {effectiveRate && (
                <p className="text-[9px] text-[var(--pro-azure)]/50 mt-0.5">
                  {effectiveRate}% effective rate
                </p>
              )}
            </div>
          </div>
          {[
            { label: 'Period', value: c.period },
            {
              label: 'Due Date',
              value: c.dueDate ? new Date(c.dueDate).toLocaleDateString() : '—' },
            {
              label: 'Remitted At',
              value: c.remittedAt
                ? new Date(c.remittedAt).toLocaleDateString()
                : '—' },
            { label: 'Description', value: c.description || '—' },
            { label: 'Notes', value: c.notes || '—' },
          ].map((f, i) => (
            <div
              key={f.label}
              className="flex justify-between gap-3 py-1.5 border-b border-slate-100"
            >
              <span className="text-[11px] font-bold text-slate-400">
                {f.label}
              </span>
              <span className="text-[11px] text-slate-600 text-right max-w-[180px] break-words">
                {f.value}
              </span>
            </div>
          ))}
          <div className="space-y-2 pt-2">
            {c.status === 'PENDING' && (
              <button
                onClick={() => {
                  onRemit(c.id);
                  onClose();
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--pro-azure-light)] bg-[var(--pro-azure-50)] hover:bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] text-sm font-semibold transition-all"
              >
                <CheckCircle2 size={14} />
                Mark as Remitted
              </button>
            )}
            <button
              onClick={() => onRecordRemittance(c)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--pro-azure-50)] hover:bg-[var(--pro-azure-100)] text-[var(--pro-azure)] text-sm font-bold transition-all"
            >
              <Building2 size={14} />
              Record Bank Remittance
            </button>
            <button
              onClick={() => onReceipt(c.id)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-white border border-slate-200 text-slate-600 text-sm font-bold transition-all"
            >
              <Printer size={14} />
              Download Receipt
            </button>
            <button
              onClick={() => onAudit(c.id, CATEGORY_LABELS[c.category])}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-white border border-slate-200 text-slate-600 text-sm font-bold transition-all"
            >
              <History size={14} />
              View Audit Trail
            </button>
          </div>
          <div className="border-t border-slate-100 pt-4">
            <NotesPanel contributionId={c.id} />
          </div>
        </div>
      </div>
    </div>
  );
};

// -- Category drill-down modal -------------------------------------------------
export const DrillDownModal: React.FC<{
  category: FundCategory;
  onClose: () => void;
}> = ({ category, onClose }) => {
  const [data, setData] = useState<DrillDown | null>(null);
useEffect(() => {
    api
      .get(`/disaster-fund/category/${category}/drill-down`)
      .then((r: any) => setData(r.data.data))
      .catch(() => {});
  }, [category]);
const maxPeriod = data
    ? Math.max(...data.byPeriod.map((p, i) => p.total), 1)
    : 1;
const remittanceRate =
    data && data.totalLevy > 0
      ? (data.totalRemitted / data.totalLevy) * 100
      : 0;
return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-2xl shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {CATEGORY_LABELS[category]}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {CATEGORY_DESCS[category]}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        {!data ? (
          <div className="p-5 text-center text-slate-400 text-sm">
            Loading...
          </div>
        ) : (
          <div className="space-y-5">
            <div className="ovds-grid-layout cols-3 gap-sm">
              {[
                {
                  label: 'Total Levy',
                  value: `ETB ${fmt(data.totalLevy)}`,
                  color: 'text-[var(--pro-azure)]' },
                {
                  label: 'Remitted',
                  value: `ETB ${fmt(data.totalRemitted)}`,
                  color: 'text-[var(--pro-azure)]' },
                {
                  label: 'Records',
                  value: String(data.count),
                  color: 'text-slate-600' },
              ].map((s, i) => (
                <div
                  key={s.label}
                  className="bg-white border border-slate-200 rounded-xl shadow-sm p-3 text-center"
                >
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    {s.label}
                  </p>
                  <p className={`text-lg font-semibold mt-1 ${s.color}`}>
                    {s.value}
                  </p>
                </div>
              ))}
            </div>
            {/* Remittance rate bar */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                  Remittance Rate
                </p>
                <span
                  className={`text-sm font-semibold ${remittanceRate >= 80 ? 'text-[var(--pro-azure)]' : remittanceRate >= 50 ? 'text-amber-600' : 'text-rose-600'}`}
                >
                  {remittanceRate.toFixed(1)}%
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${remittanceRate >= 80 ? 'bg-[var(--pro-azure-50)]0' : remittanceRate >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
                  style={{ width: `${Math.min(remittanceRate, 100)}%` }}
                />
              </div>
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">
                By Period
              </p>
              <div className="space-y-2">
                {data.byPeriod.map((p, i) => {
                  const pRate = p.total > 0 ? (p.remitted / p.total) * 100 : 0;
return (
                    <div key={p.period} className="flex items-center gap-3">
                      <span className="text-xs text-slate-500 w-20 shrink-0">
                        {p.period}
                      </span>
                      <div className="flex-1 h-4 bg-slate-200 rounded-lg overflow-hidden flex">
                        <div
                          className="h-full bg-[var(--pro-azure-50)]0/70"
                          style={{
                            width: `${(p.remitted / maxPeriod) * 100}%` }}
                        />
                        <div
                          className="h-full bg-[var(--pro-azure-50)]0/40"
                          style={{
                            width: `${((p.total - p.remitted) / maxPeriod) * 100}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-slate-400 w-10 text-right shrink-0">
                        {pRate.toFixed(0)}%
                      </span>
                      <span className="text-xs font-mono text-[var(--pro-azure)] w-28 text-right shrink-0">
                        ETB {fmt(p.total)}
                      </span>
                      <span className="text-[10px] text-slate-400 w-12 text-right shrink-0">
                        {p.count} rec
                      </span>
                    </div>
                  );
                })}
                {data.byPeriod.length === 0 && (
                  <p className="text-slate-400 text-xs">No period data.</p>
                )}
              </div>
            </div>
            {data.recent.length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">
                  Recent Contributions
                </p>
                <div className="space-y-1.5">
                  {data.recent.map((r, i) => (
                    <div
                      key={r.id}
                      className="flex items-center gap-3 py-1.5 border-b border-slate-100 last:border-0"
                    >
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${STATUS_CLS[r.status]}`}
                      >
                        {r.status}
                      </span>
                      <span className="text-xs text-slate-500 flex-1 truncate">
                        {r.description || r.period}
                      </span>
                      <span className="text-xs font-mono text-[var(--pro-azure)] shrink-0">
                        ETB {fmt(r.levyAmount)}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {r.period}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// -- Auto-Generate from Activity Modal ----------------------------------------
const AUTO_SOURCES = [
  {
    key: 'SALARY_CONTRIBUTION',
    label: 'Salary Contribution',
    desc: '1% of approved payroll net pay',
    icon: '👥',
    source: 'payroll' },
  {
    key: 'LOAN_VALUE',
    label: 'Loan Value',
    desc: '1% of approved loan amounts',
    icon: '🏦',
    source: 'loans' },
  {
    key: 'ANNUAL_SALES_REVENUE',
    label: 'Sales Revenue',
    desc: '5% of paid invoice subtotals',
    icon: '🧾',
    source: 'invoices' },
  {
    key: 'SERVICE_FEES',
    label: 'Service Fees',
    desc: '5% of mobile/bank payment invoices',
    icon: '📱',
    source: 'invoices (mobile/bank)' },
  {
    key: 'INSURANCE_PREMIUM',
    label: 'Insurance Premium',
    desc: '1% of paid insurance bills',
    icon: '🛡️',
    source: 'bills' },
  {
    key: 'AIRTIME_SALES',
    label: 'Airtime Sales',
    desc: '5% of paid airtime bills',
    icon: '📶',
    source: 'bills' },
  {
    key: 'FUEL_SALES',
    label: 'Fuel Sales',
    desc: 'ETB 200 flat per fuel bill',
    icon: '⛽',
    source: 'bills' },
  {
    key: 'TOBACCO_ALCOHOL',
    label: 'Tobacco & Alcohol',
    desc: '5% of tobacco/alcohol bills',
    icon: '🚬',
    source: 'bills' },
  {
    key: 'TICKET_SALES',
    label: 'Ticket Sales',
    desc: 'ETB 100 flat per ticket invoice',
    icon: '🎫',
    source: 'invoices' },
  {
    key: 'GOVERNMENT_SERVICES',
    label: 'Govt. Services',
    desc: 'ETB 200 per passport/visa bill',
    icon: '🏛️',
    source: 'bills' },
  {
    key: 'GOVERNMENT_BUDGET',
    label: 'Govt. Budget',
    desc: '0.25% of annual budget (quarterly)',
    icon: '📊',
    source: 'system settings' },
];
const BUSINESS_TYPE_DEFAULTS: Record<string, string[]> = {
  MANUFACTURING: [
    'ANNUAL_SALES_REVENUE',
    'LOAN_VALUE',
    'INSURANCE_PREMIUM',
    'SALARY_CONTRIBUTION',
    'FUEL_SALES',
  ],
  LARGE_ENTERPRISE: [
    'ANNUAL_SALES_REVENUE',
    'LOAN_VALUE',
    'INSURANCE_PREMIUM',
    'SALARY_CONTRIBUTION',
    'SERVICE_FEES',
    'AIRTIME_SALES',
    'TOBACCO_ALCOHOL',
    'FUEL_SALES',
  ],
  MEDIUM_ENTERPRISE: [
    'ANNUAL_SALES_REVENUE',
    'LOAN_VALUE',
    'INSURANCE_PREMIUM',
    'SALARY_CONTRIBUTION',
    'SERVICE_FEES',
  ],
  SMALL_BUSINESS: ['ANNUAL_SALES_REVENUE', 'LOAN_VALUE', 'SALARY_CONTRIBUTION'],
  FREELANCER: ['SALARY_CONTRIBUTION', 'SERVICE_FEES'],
  GOVERNMENT: [
    'GOVERNMENT_BUDGET',
    'GOVERNMENT_SERVICES',
    'SALARY_CONTRIBUTION',
  ] };
