/* eslint-disable */
// Extracted from DisasterFund.tsx — financial-reports tab content
import React from 'react';
import { BarChart3, TrendingUp, FileText, Download } from 'lucide-react';
import type { Summary } from './types-and-constants';
import { fmt } from './types-and-constants';

export interface FinancialReportsTabProps {
  summary: Summary | null;
}

export const FinancialReportsTabContent: React.FC<FinancialReportsTabProps> = ({ summary }) => (

        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
          {/* Header */}
          <div className="bg-gradient-to-r from-[var(--pro-azure-dark)] to-teal-800 rounded-xl p-5 text-white flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-[var(--pro-azure-100)] border border-[var(--pro-azure)]/30 rounded-xl flex items-center justify-center shrink-0">
                <BarChart3 size={22} className="text-[var(--pro-azure-dark)]" />
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-900/40 mb-0.5">
                  Integrated Financial Platform
                </p>
                <h2 className="text-xl font-semibold text-slate-900">
                  Financial Reports & Statements
                </h2>
                <p className="text-xs text-slate-900/50 mt-0.5">
                  Know your cash position — Balance Sheet · P&L · Trial Balance · AR/AP Aging · Cash Flow
                </p>
              </div>
            </div>
            <div className="flex gap-2 flex-wrap">
              {[
                {
                  label: 'Accounting',
                  to: '/accounting',
                  color: 'bg-[var(--pro-azure-100)] dark:bg-white/10 hover:bg-white/20 text-slate-900' },
                {
                  label: 'Invoices',
                  to: '/sales/invoices',
                  color: 'bg-[var(--pro-azure-100)] dark:bg-white/10 hover:bg-white/20 text-slate-900' },
                {
                  label: 'Bills',
                  to: '/purchases/bills',
                  color: 'bg-[var(--pro-azure-100)] dark:bg-white/10 hover:bg-white/20 text-slate-900' },
                {
                  label: 'VAT Admin',
                  to: '/tax/vat',
                  color: 'bg-[var(--pro-azure-100)] dark:bg-white/10 hover:bg-white/20 text-slate-900' },
              ].map((l, i) => (
                <a
                  key={l.label}
                  href={l.to}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--pro-azure-100)] dark:border-white/10 transition-all ${l.color}`}
                >
                  {l.label}
                </a>
              ))}
            </div>
          </div>
          {/* Financial health + KPI strip */}
          <div className="ovds-grid-layout cols-auto" style={{ '--grid-col-min': '160px' } as React.CSSProperties}>
            {/* Health score card */}
            {healthScore && (
              <div
                className={`col-span-2 rounded-xl p-5 border flex items-center gap-5 ${healthScore.grade === 'A' ? 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)]' : healthScore.grade === 'B' ? 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)]' : 'bg-amber-50 border-amber-200'}`}
              >
                <div
                  className={`w-16 h-16 rounded-xl flex items-center justify-center text-3xl font-semibold shrink-0 ${healthScore.grade === 'A' ? 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)]' : healthScore.grade === 'B' ? 'bg-[var(--pro-azure-100)] text-[var(--pro-azure)]' : 'bg-amber-100 text-amber-700'}`}
                >
                  {healthScore.grade}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                    Financial Health
                  </p>
                  <p
                    className={`text-2xl font-semibold mt-0.5 ${healthScore.grade === 'A' ? 'text-[var(--pro-azure-dark)]' : healthScore.grade === 'B' ? 'text-[var(--pro-azure)]' : 'text-amber-700'}`}
                  >
                    {healthScore.overall ?? 0}%
                  </p>
                  <div className="w-full h-1.5 bg-white/60 rounded-full mt-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${healthScore.grade === 'A' ? 'bg-[var(--pro-azure-50)]0' : healthScore.grade === 'B' ? 'bg-[var(--pro-azure-50)]0' : 'bg-amber-500'}`}
                      style={{ width: `${healthScore.overall ?? 0}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
            {[
              {
                label: 'Net Profit',
                value: `ETB ${fmt(finSummary?.netProfit ?? 0)}`,
                sub: 'monthly position',
                color:
                  (finSummary?.netProfit ?? 0) >= 0
                    ? 'text-[var(--pro-azure-dark)]'
                    : 'text-rose-700',
                bg: 'bg-white dark:bg-white' },
              {
                label: 'Total Assets',
                value: accountBalances
                  ? `ETB ${fmt(accountBalances.totals?.assets ?? 0)}`
                  : '—',
                sub: 'from GL',
                color: 'text-[var(--pro-azure)]',
                bg: 'bg-white dark:bg-white' },
              {
                label: 'Bank Balance',
                value: `ETB ${fmt(banks.reduce((s: number, b: any) => s + Number(b.balance), 0))}`,
                sub: `${banks.length} accounts`,
                color: 'text-[var(--pro-azure-dark)]',
                bg: 'bg-white dark:bg-white' },
              {
                label: 'GL Accounts',
                value: accounts.length,
                sub: `${accounts.filter((a: any) => a.isActive).length} active`,
                color: 'text-violet-700',
                bg: 'bg-white dark:bg-white' },
            ].map((k, i) => (
              <div
                key={k.label}
                className={`${k.bg} rounded-xl p-4 border border-slate-200 dark:border-slate-100`}
              >
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                  {k.label}
                </p>
                <p className={`text-lg font-semibold mt-1 ${k.color}`}>
                  {k.value}
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">{k.sub}</p>
              </div>
            ))}
          </div>

          {/* Quick-access report tiles */}
          <div className="ovds-grid-layout cols-auto" style={{ '--grid-col-min': '130px' } as React.CSSProperties}>
            {(
              [
                {
                  key: 'balance-sheet',
                  label: 'Balance Sheet',
                  icon: <Scale size={18} />,
                  color: 'text-[var(--pro-azure)]',
                  bg: 'bg-[var(--pro-azure-50)]',
                  border: 'border-[var(--pro-azure-100)]',
                  activeBg: 'bg-[var(--pro-azure-50)]0' },
                {
                  key: 'profit-loss',
                  label: 'Profit & Loss',
                  icon: <TrendingUp size={18} />,
                  color: 'text-[var(--pro-azure)]',
                  bg: 'bg-[var(--pro-azure-50)]',
                  border: 'border-[var(--pro-azure-100)]',
                  activeBg: 'bg-[var(--pro-azure-50)]0' },
                {
                  key: 'trial-balance',
                  label: 'Trial Balance',
                  icon: <BarChart3 size={18} />,
                  color: 'text-violet-600',
                  bg: 'bg-violet-50',
                  border: 'border-violet-200',
                  activeBg: 'bg-[var(--pro-azure-50)]0' },
                {
                  key: 'ar-aging',
                  label: 'AR Aging',
                  icon: <ArrowUpRight size={18} />,
                  color: 'text-amber-600',
                  bg: 'bg-amber-50',
                  border: 'border-amber-200',
                  activeBg: 'bg-amber-600' },
                {
                  key: 'ap-aging',
                  label: 'AP Aging',
                  icon: <ArrowDownRight size={18} />,
                  color: 'text-rose-600',
                  bg: 'bg-rose-50',
                  border: 'border-rose-200',
                  activeBg: 'bg-rose-600' },
                {
                  key: 'cash-flow',
                  label: 'Cash Flow',
                  icon: <Wallet size={18} />,
                  color: 'text-teal-600',
                  bg: 'bg-teal-50',
                  border: 'border-teal-200',
                  activeBg: 'bg-teal-600' },
                {
                  key: 'expense-summary',
                  label: 'Expenses',
                  icon: <FileText size={18} />,
                  color: 'text-[var(--pro-azure)]',
                  bg: 'bg-[var(--pro-azure-50)]',
                  border: 'border-orange-200',
                  activeBg: 'bg-amber-600' },
              ] as const
            ).map((r, i) => {
              const isActive = activeReportType === r.key;
return (
                <button
                  key={r.key}
                  onClick={() => {
                    setActiveReportType(r.key);
                    document
                      .getElementById('reports-panel-anchor')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all text-center ${isActive ? `${r.activeBg} border-transparent text-slate-900 shadow-lg` : `${r.bg} ${r.border} hover:shadow-md hover:-translate-y-0.5`}`}
                >
                  <span className={isActive ? 'text-slate-900' : r.color}>
                    {r.icon}
                  </span>
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wider leading-tight ${isActive ? 'text-slate-900' : r.color}`}
                  >
                    {r.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            id="reports-panel-anchor"
            className="bg-white dark:ovds-widget-card dark:border-slate-100 p-5"
          >
            <ReportsPanel initialReportType={activeReportType || undefined} />
          </div>
          <div className="bg-white dark:ovds-widget-card dark:border-slate-100 p-5">
            <PeriodManager />
          </div>
        </div>
      )}

);