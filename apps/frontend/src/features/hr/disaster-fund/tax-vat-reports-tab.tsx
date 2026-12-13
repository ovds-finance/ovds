/* eslint-disable */
// Extracted from DisasterFund.tsx — tax-vat-reports tab content
import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { fmt } from './types-and-constants';

export interface TaxVatReportsTabProps {
  selectedCompanyId: string | undefined;
  tab: string;
}

export const TaxVatReportsTabContent: React.FC<TaxVatReportsTabProps> = ({ selectedCompanyId, tab }) => (

        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
          {/* Header */}
          <div className="bg-gradient-to-r from-[var(--pro-azure-dark)] to-teal-900 rounded-xl p-5 text-white flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-[var(--pro-azure-100)] dark:bg-[var(--pro-azure-50)]0/20 border border-[var(--pro-azure-100)] dark:border-[var(--pro-azure)]/30 rounded-xl flex items-center justify-center shrink-0">
                <ShieldCheck size={22} className="text-[var(--pro-azure)] dark:text-green-300" />
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-900/40 mb-0.5">
                  Tax & Government Compliance
                </p>
                <h2 className="text-xl font-semibold text-slate-900">
                  VAT & Tax Withholding Reports
                </h2>
                <p className="text-xs text-slate-900/50 mt-0.5">
                  Maintain compliance — know your tax days and never miss them · VAT withholding · ERCA submission
                </p>
              </div>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Link
                to="/tax/vat"
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--pro-azure-100)] dark:border-white/10 bg-[var(--pro-azure-100)] dark:bg-white/10 hover:bg-white/20 text-slate-900 transition-all"
              >
                VAT Admin
              </Link>
              <Link
                to="/purchases/bills"
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--pro-azure-100)] dark:border-white/10 bg-[var(--pro-azure-100)] dark:bg-white/10 hover:bg-white/20 text-slate-900 transition-all"
              >
                Purchase Bills
              </Link>
              <Link
                to="/sales/invoices"
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--pro-azure-100)] dark:border-white/10 bg-[var(--pro-azure-100)] dark:bg-white/10 hover:bg-white/20 text-slate-900 transition-all"
              >
                Sales Invoices
              </Link>
            </div>
          </div>
          {/* Government Submission Banner */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-[var(--pro-azure-50)]0/20 rounded-xl flex items-center justify-center shrink-0">
                <Globe size={18} className="text-[var(--pro-azure)]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Submit to Tax & Government Service (ERCA)
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Aged summary of tax withholding, VAT withholding, and VAT
                  report — entire system, one submission
                </p>
              </div>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setRootTab('disaster-fund')}
                className="flex items-center gap-2 px-4 py-2.5 bg-slate-200 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all border border-slate-300"
              >
                <ShieldAlert size={14} /> Disaster Fund ERCA
              </button>
              <button
                onClick={() => {
                  const w = window.open('', '_blank');
if (!w) return;
                  w.document
                    .write(`<!DOCTYPE html><html><head><title>Tax & VAT Withholding Submission</title>
                  <style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,sans-serif;padding:40px;color:#1e293b;font-size:11px}
                  h1{font-size:18px;font-weight:900;margin-bottom:4px}h2{font-size:13px;font-weight:900;margin:20px 0 10px}
                  .badge{display:inline-block;padding:3px 10px;border-radius:20px;font-size:9px;font-weight:900;text-transform:uppercase;background:#dcfce7;color:#166534}
                  table{width:100%;border-collapse:collapse;margin-top:8px}th{background:#f8fafc;padding:7px 10px;text-align:left;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#64748b;border-bottom:2px solid #e2e8f0}
                  td{padding:6px 10px;border-bottom:1px solid #f1f5f9;font-size:10px}.total-row td{font-weight:900;background:#f8fafc;border-top:2px solid #e2e8f0}
                  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:16px 0}
                  .card{background:#f8fafc;padding:16px;border-radius:8px;border:1px solid #e2e8f0}
                  .card p:first-child{font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:4px}
                  .card p:last-child{font-size:15px;font-weight:900}</style></head>
                  <body>
                  <h1>Tax & VAT Withholding Report</h1>
                  <p style="color:#64748b;font-size:11px;margin-bottom:4px">Submitted to Ethiopian Revenue and Customs Authority (ERCA)</p>
                  <p style="color:#64748b;font-size:10px;margin-bottom:16px">Generated: ${new Date().toLocaleString()} &nbsp;|&nbsp; Period: ${new Date().toLocaleDateString('en-ET', { month: 'long', year: 'numeric' })}</p>
                  <span class="badge">System-Wide Combined Report</span>
                  <h2>Aged Summary — Unremitted Withholding</h2>
                  <div class="grid">
                    <div class="card"><p>Current (0-30 days)</p><p style="color:#00E784">ETB —</p></div>
                    <div class="card"><p>31-60 Days</p><p style="color:#d97706">ETB —</p></div>
                    <div class="card"><p>61-90 Days</p><p style="color:#ea580c">ETB —</p></div>
                    <div class="card"><p>90+ Days (Overdue)</p><p style="color:#e11d48">ETB —</p></div>
                  </div>
                  <h2>VAT Withholding Register</h2>
                  <table><thead><tr><th>Supplier</th><th>TIN</th><th>Invoice Date</th><th>Invoice Amount</th><th>VAT Withheld (15%)</th><th>Status</th></tr></thead>
                  <tbody><tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">See system VAT withholding register</td></tr></tbody></table>
                  <h2>Income Tax Withholding Register</h2>
                  <table><thead><tr><th>Supplier</th><th>TIN</th><th>Invoice Date</th><th>Invoice Amount</th><th>Tax Withheld (2%)</th><th>Status</th></tr></thead>
                  <tbody><tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">See system income tax withholding register</td></tr></tbody></table>
                  <h2>VAT Return Summary</h2>
                  <table><thead><tr><th>Description</th><th>Amount (ETB)</th></tr></thead>
                  <tbody>
                    <tr><td>Output VAT (from Sales Invoices)</td><td>—</td></tr>
                    <tr><td>Input VAT (from Purchase Bills)</td><td>—</td></tr>
                    <tr class="total-row"><td>Net VAT Payable / (Refundable)</td><td>—</td></tr>
                  </tbody></table>
                  <p style="margin-top:32px;font-size:9px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:12px">
                    This report is generated from the integrated financial system. All figures are subject to final audit verification.
                    Submitted in compliance with ERCA regulations and Ethiopian VAT Proclamation No. 1341/2024 · DRRF Regulation No. 570/2025.
                  </p>
                  </body></html>`);
                  w.document.close();
                  w.print();
                  w.addEventListener('afterprint', () => w.close());
                }}
                className="flex items-center gap-2 px-4 py-2.5 bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] text-slate-900 rounded-xl text-xs font-bold transition-all shadow-lg shadow-green-500/20"
              >
                <Printer size={14} /> Print Submission Report
              </button>
              <button
                onClick={() =>
                  toast.success(
                    'Submission package prepared — review and confirm in ERCA portal',
                  )
                }
                className="flex items-center gap-2 px-4 py-2.5 bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] text-slate-900 rounded-xl text-xs font-bold transition-all shadow-lg shadow-green-500/20"
              >
                <Send size={14} /> Submit to ERCA
              </button>
            </div>
          </div>

          {/* Live aged withholding KPI strip */}
          <div className="ovds-grid-layout cols-4">
            {[
              {
                label: 'Total Withheld',
                value: `ETB ${fmt(withholdingApiData.total)}`,
                color: 'text-slate-700',
                bg: 'bg-white dark:bg-white',
                border: 'border-slate-200' },
              {
                label: 'Unremitted (Aged)',
                value: `ETB ${fmt(withholdingApiData.unremitted)}`,
                color: 'text-amber-700',
                bg: 'bg-amber-50',
                border: 'border-amber-200' },
              {
                label: 'VAT Withholding',
                value: '15% rate',
                color: 'text-[var(--pro-azure-dark)]',
                bg: 'bg-[var(--pro-azure-50)]',
                border: 'border-[var(--pro-azure-100)]' },
              {
                label: 'Income Tax W/H',
                value: '2% rate',
                color: 'text-[var(--pro-azure)]',
                bg: 'bg-[var(--pro-azure-50)]',
                border: 'border-[var(--pro-azure-100)]' },
            ].map((k, i) => (
              <div
                key={k.label}
                className={`${k.bg} border ${k.border} rounded-xl p-4`}
              >
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                  {k.label}
                </p>
                <p className={`text-lg font-semibold mt-1 ${k.color}`}>
                  {k.value}
                </p>
                {k.label === 'Unremitted (Aged)' &&
                  withholdingSummary.count > 0 && (
                    <p className="text-[10px] text-amber-600 mt-0.5">
                      {withholdingSummary.count} items pending
                    </p>
                  )}
              </div>
            ))}
          </div>
          <div className="ovds-grid-layout cols-3">
            {[
              {
                title: 'VAT Return',
                desc: 'Monthly output vs input VAT reconciliation',
                icon: <BarChart3 size={16} />,
                color: 'text-[var(--pro-azure)]',
                bg: 'bg-[var(--pro-azure-50)]',
                border: 'border-[var(--pro-azure-100)]',
                items: [
                  'Output VAT from sales invoices',
                  'Input VAT from purchase bills',
                  'Net VAT payable / refundable',
                  'Filed to ERCA by 30th of following month',
                ] },
              {
                title: 'VAT Withholding',
                desc: '15% withheld from VAT-registered suppliers',
                icon: <ShieldCheck size={16} />,
                color: 'text-[var(--pro-azure)]',
                bg: 'bg-[var(--pro-azure-50)]',
                border: 'border-[var(--pro-azure-100)]',
                items: [
                  'Supplier TIN verification',
                  'Invoice-level withholding register',
                  'Aged summary (0-30, 31-60, 61-90, 90+)',
                  'Remittance to ERCA within 30 days',
                ] },
              {
                title: 'Income Tax Withholding',
                desc: '2% withheld on local purchases ≥ ETB 10,000',
                icon: <FileText size={16} />,
                color: 'text-violet-600',
                bg: 'bg-violet-50',
                border: 'border-violet-200',
                items: [
                  'Auto-detected from purchase bills',
                  'Supplier TIN required',
                  'Aged summary tracking',
                  'Monthly remittance to ERCA',
                ] },
            ].map((c, i) => (
              <div
                key={c.title}
                className={`${c.bg} border ${c.border} rounded-xl p-5`}
              >
                <div className="flex items-center gap-3 mb-4">
                  <div
                    className={`w-9 h-9 rounded-xl bg-white flex items-center justify-center ${c.color}`}
                  >
                    {c.icon}
                  </div>
                  <div>
                    <p className={`text-sm font-semibold ${c.color}`}>{c.title}</p>
                    <p className="ovds-caption">{c.desc}</p>
                  </div>
                </div>
                <ul className="space-y-2">
                  {c.items.map((item, i) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-xs text-slate-400"
                    >
                      <CheckCircle2
                        size={12}
                        className={`${c.color} shrink-0 mt-0.5`}
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="bg-white dark:ovds-widget-card dark:border-slate-100 p-5">
            <div className="flex flex-col items-center gap-4 py-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)] flex items-center justify-center">
                <ShieldCheck size={24} className="text-[var(--pro-azure)]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-900">Full VAT & Withholding Register</p>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  The complete VAT withholding register, input/output ledgers, refund tracker, and ERCA filing tools are in the VAT Administration page.
                </p>
              </div>
              <Link
                to="/tax/vat"
                className="flex items-center gap-2 px-5 py-2.5 bg-[var(--pro-azure)] text-white rounded-xl text-sm font-bold hover:bg-[var(--pro-azure-dark)] transition-colors shadow-lg shadow-green-500/20"
              >
                <ExternalLink size={14} /> Open VAT Administration
              </Link>
              <p className="text-[10px] text-slate-500">
                Withholding unremitted: <span className="font-semibold text-amber-600">ETB {fmt(withholdingApiData.unremitted)}</span>
                {withholdingApiData.count > 0 && <span className="ml-1">({withholdingApiData.count} items)</span>}
              </p>
            </div>
          </div>
        </div>
      )}

      {rootTab === 'accounting' && (
        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
          {/* Header */}
          <div className="bg-[var(--pro-azure-50)] dark:bg-gradient-to-r dark:from-green-900 dark:to-slate-900 rounded-xl p-5 text-white flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-[var(--pro-azure-100)] dark:bg-[var(--pro-azure-50)]0/20 border border-[var(--pro-azure-100)] dark:border-[var(--pro-azure)]/30 rounded-xl flex items-center justify-center shrink-0">
                <Landmark size={22} className="text-[var(--pro-azure)] dark:text-green-300" />
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-900/40 mb-0.5">
                  Full Accounting Suite
                </p>
                <h2 className="text-xl font-semibold text-slate-900">
                  Chart of Accounts & Accounting
                </h2>
                <p className="text-xs text-slate-900/50 mt-0.5">
                  Maintain clean records — journal entries · bank reconciliation · financial reports · never miss a tax day
                </p>
              </div>
            </div>
            <button
              onClick={fetchAccounting}
              className="p-2.5 rounded-xl hover:bg-[var(--pro-azure-100)] dark:bg-white/10 text-slate-900/60 hover:text-slate-900 transition-all"
              title="Refresh"
            >
              <RefreshCw
                size={16}
                className={accLoading ? 'animate-spin' : ''}
              />
            </button>
          </div>
          {/* KPI strip */}
          {!accLoading && (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
              {[
                {
                  label: 'GL Accounts',
                  value: accounts.length,
                  sub: `${accounts.filter((a: any) => a.isActive).length} active`,
                  color: 'text-[var(--pro-azure)]',
                  bg: 'bg-[var(--pro-azure-50)]',
                  tab: 'accounts' as AccTab },
                {
                  label: 'Journal Entries',
                  value: journals.length,
                  sub: 'posted entries',
                  color: 'text-violet-700',
                  bg: 'bg-violet-50',
                  tab: 'journal' as AccTab },
                {
                  label: 'Bank Balance',
                  value: `ETB ${fmt(banks.reduce((s: number, b: any) => s + Number(b.balance), 0))}`,
                  sub: `${banks.length} accounts`,
                  color: 'text-[var(--pro-azure-dark)]',
                  bg: 'bg-[var(--pro-azure-50)]',
                  tab: 'banks' as AccTab },
                {
                  label: 'Unreconciled',
                  value: reconSummary?.totalPending ?? '—',
                  sub: 'bank transactions',
                  color:
                    (reconSummary?.totalPending ?? 0) > 0
                      ? 'text-amber-700'
                      : 'text-[var(--pro-azure-dark)]',
                  bg:
                    (reconSummary?.totalPending ?? 0) > 0
                      ? 'bg-amber-50'
                      : 'bg-[var(--pro-azure-50)]',
                  tab: 'reconcile' as AccTab },
                {
                  label: 'Total Assets',
                  value: accountBalances
                    ? `ETB ${fmt(accountBalances.totals?.assets ?? 0)}`
                    : '—',
                  sub: 'from GL',
                  color: 'text-[var(--pro-azure)]',
                  bg: 'bg-[var(--pro-azure-50)]',
                  tab: 'reports' as AccTab },
                {
                  label: 'Net Worth',
                  value: accountBalances
                    ? `ETB ${fmt((accountBalances.totals?.equity ?? 0) + ((accountBalances.totals?.income ?? 0) - (accountBalances.totals?.expenses ?? 0)))}`
                    : '—',
                  sub: 'equity + P&L',
                  color:
                    (accountBalances?.totals?.equity ?? 0) >= 0
                      ? 'text-[var(--pro-azure-dark)]'
                      : 'text-rose-700',
                  bg: 'bg-white',
                  tab: 'reports' as AccTab },
              ].map((k, i) => (
                <button
                  key={k.label}
                  onClick={() => setAccTab(k.tab)}
                  className={`${k.bg} rounded-xl p-4 border border-current/10 text-left hover:shadow-md hover:-translate-y-0.5 transition-all`}
                >
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                    {k.label}
                  </p>
                  <p className={`text-lg font-semibold mt-1 ${k.color}`}>
                    {typeof k.value === 'number' ? k.value : k.value}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">{k.sub}</p>
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl w-fit">
            {[
              {
                key: 'accounts',
                label: 'Chart of Accounts',
                icon: <Landmark size={14} /> },
              {
                key: 'journal',
                label: 'Journal Entries',
                icon: <BookOpen size={14} /> },
              {
                key: 'banks',
                label: 'Bank Accounts',
                icon: <Wallet size={14} /> },
              { key: 'vendors', label: 'Vendors', icon: <Users2 size={14} /> },
              {
                key: 'recurring',
                label: 'Recurring',
                icon: <RefreshCw size={14} /> },
              {
                key: 'reconcile',
                label: 'Reconciliation',
                icon: <ShieldAlert size={14} />,
                badge: reconSummary?.totalPending },
              {
                key: 'reports',
                label: 'Financial Reports',
                icon: <BarChart3 size={14} /> },
            ].map((t, i) => (
              <button
                key={t.key}
                onClick={() => setAccTab(t.key as any)}
                className={`relative flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${accTab === t.key ? 'bg-white dark:bg-slate-200 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-400 hover:text-slate-700'}`}
              >
                {t.icon} {t.label}
                {'badge' in t && t.badge > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-amber-500 text-white text-[10px] font-medium rounded-full flex items-center justify-center">
                    {t.badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="bg-white dark:ovds-widget-card dark:border-slate-100 p-6 min-h-[400px]">
            {accTab === 'accounts' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative">
                      <Search
                        size={13}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                      <input
                        value={accSearch}
                        onChange={(e) => setAccSearch(e.target.value)}
                        placeholder="Search accounts…"
                        className="pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-teal-400/20 w-52"
                      />
                    </div>
                    <select
                      value={accTypeFilter}
                      onChange={(e) => setAccTypeFilter(e.target.value)}
                      className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-teal-400/20"
                    >
                      <option value="">All Types</option>
                      {[
                        'ASSET',
                        'LIABILITY',
                        'EQUITY',
                        'INCOME',
                        'EXPENSE',
                      ].map((t, i) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    {(accSearch || accTypeFilter) && (
                      <button
                        onClick={() => {
                          setAccSearch('');
                          setAccTypeFilter('');
                        }}
                        className="text-xs text-slate-500 hover:text-slate-400 transition-colors"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const rows = accounts
                          .filter(
                            (a: any) =>
                              (!accSearch ||
                                a.name
                                  .toLowerCase()
                                  .includes(accSearch.toLowerCase()) ||
                                a.code
                                  .toLowerCase()
                                  .includes(accSearch.toLowerCase())) &&
                              (!accTypeFilter || a.type === accTypeFilter),
                          )
                          .map(
                            (a: any) =>
                              `${a.code},"${a.name}",${a.type},${a.category?.replace(/_/g, ' ')},${a.isActive ? 'Active' : 'Inactive'}`,
                          )
                          .join('\n');
const blob = new Blob(
                          [`Code,Name,Type,Category,Status\n${rows}`],
                          { type: 'text/csv' },
                        );
const url = URL.createObjectURL(blob);
const link = document.createElement('a');
                        link.href = url;
                        link.download = `chart_of_accounts_${new Date().toISOString().split('T')[0]}.csv`;
                        link.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="flex items-center gap-2 px-3 py-2 border border-slate-200 text-slate-400 rounded-xl text-sm font-bold hover:bg-slate-50 transition-all"
                    >
                      <Download size={14} /> CSV
                    </button>
                    <button
                      onClick={() => {
                        setEditingAccount(null);
                        setShowAccountModal(true);
                      }}
                      className="flex items-center gap-2 px-4 py-2 bg-[var(--pro-azure)] text-white rounded-xl text-sm font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                    >
                      <Plus size={16} /> New Account
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm ovds-table">
                    <thead>
                      <tr className="bg-white border-b border-slate-100">
                        <th className="text-left px-4 py-3 ovds-label">
                          Code
                        </th>
                        <th className="text-left px-4 py-3 ovds-label">
                          Account Name
                        </th>
                        <th className="text-left px-4 py-3 ovds-label">
                          Category
                        </th>
                        <th className="text-right px-4 py-3 ovds-label">
                          Balance
                        </th>
                        <th className="px-4 py-3"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(() => {
                        const balMap = new Map(
                          (accountBalances?.accounts || []).map((a: any) => [
                            a.id,
                            a.balance,
                          ]),
                        );
const TYPE_COLORS: Record<string, string> = {
                          ASSET: 'text-[var(--pro-azure)]',
                          LIABILITY: 'text-rose-700',
                          EQUITY: 'text-violet-700',
                          INCOME: 'text-[var(--pro-azure-dark)]',
                          EXPENSE: 'text-amber-700' };
const TYPE_BG: Record<string, string> = {
                          ASSET: 'bg-[var(--pro-azure-50)]',
                          LIABILITY: 'bg-rose-50',
                          EQUITY: 'bg-violet-50',
                          INCOME: 'bg-[var(--pro-azure-50)]',
                          EXPENSE: 'bg-amber-50' };
const grouped = [
                          'ASSET',
                          'LIABILITY',
                          'EQUITY',
                          'INCOME',
                          'EXPENSE',
                        ].reduce(
                          (acc, type) => {
                            const items = accounts.filter(
                              (a: any) =>
                                a.type === type &&
                                (!accSearch ||
                                  a.name
                                    .toLowerCase()
                                    .includes(accSearch.toLowerCase()) ||
                                  a.code
                                    .toLowerCase()
                                    .includes(accSearch.toLowerCase())) &&
                                (!accTypeFilter || a.type === accTypeFilter),
                            );
if (items.length) acc[type] = items;
return acc;
                          },
                          {} as Record<string, any[]>,
                        );
return Object.entries(grouped).map(([type, items]) => (
                          <React.Fragment key={type}>
                            <tr className="bg-slate-50/80 border-b border-slate-200">
                              <td colSpan={5} className="px-4 py-2">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`text-[10px] font-semibold uppercase tracking-wider ${TYPE_COLORS[type] ?? 'text-slate-400'}`}
                                  >
                                    {type}
                                  </span>
                                  <span className="text-[10px] text-slate-500">
                                    ({items.length})
                                  </span>
                                  {accountBalances && (
                                    <span
                                      className={`ml-auto text-[10px] font-semibold px-2 py-0.5 rounded-full ${TYPE_BG[type]} ${TYPE_COLORS[type]}`}
                                    >
                                      ETB{' '}
                                      {fmt(
                                        items.reduce(
                                          (s: number, a: any) =>
                                            s + (balMap.get(a.id) ?? 0),
                                          0,
                                        ),
                                      )}
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                            {items.map((a: any) => {
                              const bal = balMap.get(a.id) ?? 0;
return (
                                <tr
                                  key={a.id}
                                  className="hover:bg-slate-50 transition-colors"
                                >
                                  <td className="px-4 py-3 font-mono text-xs text-slate-400">
                                    {a.code}
                                  </td>
                                  <td className="px-4 py-3 font-bold text-slate-700">
                                    {a.name}
                                  </td>
                                  <td className="px-4 py-3 text-xs text-slate-400">
                                    {a.category?.replace(/_/g, ' ')}
                                  </td>
                                  <td
                                    className={`px-4 py-3 text-right font-semibold text-sm ${bal > 0 ? 'text-slate-800' : bal < 0 ? 'text-rose-600' : 'text-slate-600'}`}
                                  >
                                    {bal !== 0 ? fmt(bal) : '—'}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <button
                                      onClick={() => setLedgerAccount(a)}
                                      className="p-1.5 text-slate-500 hover:text-violet-600 transition-colors"
                                      title="View Ledger"
                                    >
                                      <BookOpen size={14} />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </React.Fragment>
                        ));
                      })()}
                      {!accounts.length && (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-4 py-12 text-center text-slate-500 text-sm"
                          >
                            <div className="flex flex-col items-center gap-3">
                              <Landmark size={36} className="text-slate-700" />
                              <p className="font-bold text-slate-400">
                                No accounts yet
                              </p>
                              <button
                                onClick={async () => {
                                  try {
                                    const res = await api.post(
                                      '/ovds/accounts/seed',
                                      {},
                                    );
toast.success(
                                      res.data.data?.message ||
                                        'Default accounts created',
                                    );
                                    fetchAccounting();
                                  }
catch (err: any) {
                                    toast.error(
                                      err.response?.data?.message ||
                                        'Failed to seed',
                                    );
                                  }
                                }}
                                className="flex items-center gap-2 px-4 py-2 bg-[var(--pro-azure)] text-white rounded-xl text-sm font-bold hover:bg-[var(--pro-azure-dark)]"
                              >
                                <Plus size={14} /> Setup Default Chart of
                                Accounts
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {accTab === 'journal' && (
              <div className="space-y-4">
                {/* Filter bar */}
                <div className="flex flex-wrap gap-3 items-end p-4 bg-white rounded-2xl border border-slate-200">
                  <div className="flex-1 min-w-44 space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                      Search
                    </label>
                    <div className="relative">
                      <Search
                        size={12}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                      <input
                        value={jSearch}
                        onChange={(e) => setJSearch(e.target.value)}
                        placeholder="Reference or description…"
                        className="w-full pl-8 pr-3 py-2 bg-white dark:bg-white border border-slate-200 dark:border-slate-200 rounded-xl text-sm text-slate-800 dark:text-slate-700 outline-none focus:ring-2 focus:ring-teal-400/20"
                      />
                    </div>
                  </div>
                  {[
                    { label: 'From', val: jDateFrom, set: setJDateFrom },
                    { label: 'To', val: jDateTo, set: setJDateTo },
                  ].map((f, i) => (
                    <div key={f.label} className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                        {f.label}
                      </label>
                      <input
                        type="date"
                        value={f.val}
                        onChange={(e) => f.set(e.target.value)}
                        className="px-3 py-2 bg-white dark:bg-white border border-slate-200 dark:border-slate-200 rounded-xl text-sm text-slate-800 dark:text-slate-700 outline-none focus:ring-2 focus:ring-teal-400/20"
                      />
                    </div>
                  ))}
                  <button
                    onClick={fetchAccounting}
                    className="flex items-center gap-2 px-4 py-2 bg-[var(--pro-azure)] text-white rounded-xl text-sm font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                  >
                    <RefreshCw size={13} /> Apply
                  </button>
                  {(jSearch || jDateFrom || jDateTo) && (
                    <button
                      onClick={() => {
                        setJSearch('');
                        setJDateFrom('');
                        setJDateTo('');
                      }}
                      className="text-xs text-slate-500 hover:text-slate-400 transition-colors"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setJournalModalIsTemplate(false);
                      setShowJournalModal(true);
                    }}
                    className="ml-auto flex items-center gap-2 px-4 py-2 bg-white text-slate-900 rounded-xl text-sm font-bold hover:bg-slate-200 transition-all"
                  >
                    <Plus size={15} /> New Entry
                  </button>
                </div>
                {/* Summary strip */}
                {journals.length > 0 && (
                  <div className="ovds-grid-layout cols-3 gap-sm">
                    {[
                      {
                        label: 'Entries',
                        value: String(journals.length),
                        color: 'text-slate-700',
                        bg: 'bg-white' },
                      {
                        label: 'Total Debits',
                        value: `ETB ${fmt(journals.reduce((s: number, j: any) => s + (j.lines || []).reduce((ls: number, l: any) => ls + Number(l.debit || 0), 0), 0))}`,
                        color: 'text-[var(--pro-azure)]',
                        bg: 'bg-[var(--pro-azure-50)]' },
                      {
                        label: 'Total Credits',
                        value: `ETB ${fmt(journals.reduce((s: number, j: any) => s + (j.lines || []).reduce((ls: number, l: any) => ls + Number(l.credit || 0), 0), 0))}`,
                        color: 'text-rose-700',
                        bg: 'bg-rose-50' },
                    ].map((k, i) => (
                      <div
                        key={k.label}
                        className={`${k.bg} rounded-xl p-3 border border-current/10`}
                      >
                        <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                          {k.label}
                        </p>
                        <p className={`text-lg font-semibold mt-0.5 ${k.color}`}>
                          {k.value}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                {/* Entry list */}
                <div className="space-y-2">
                  {journals.map((j: any) => {
                    const totalDebit = (j.lines || []).reduce(
                      (s: number, l: any) => s + Number(l.debit || 0),
                      0,
                    );
const totalCredit = (j.lines || []).reduce(
                      (s: number, l: any) => s + Number(l.credit || 0),
                      0,
                    );
const amount = totalDebit || j.totalAmount || 0;
return (
                      <div
                        key={j.id}
                        className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:border-slate-300 transition-all"
                      >
                        <div className="flex items-center gap-4 px-5 py-4">
                          <div className="w-9 h-9 bg-violet-50 rounded-xl flex items-center justify-center shrink-0">
                            <FileText size={15} className="text-violet-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-slate-800 truncate">
                              {j.description}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {j.reference && (
                                <span className="font-mono mr-2 text-slate-400">
                                  {j.reference}
                                </span>
                              )}
                              {j.date
                                ? new Date(j.date).toLocaleDateString()
                                : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ${j.status === 'POSTED' ? 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)]' : 'bg-amber-100 text-amber-700'}`}
                            >
                              {j.status}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              ETB {fmt(amount)}
                            </span>
                          </div>
                        </div>
                        {(j.lines || []).length > 0 && (
                          <div className="border-t border-slate-100 px-5 pb-3">
                            <table className="w-full text-xs mt-2 ovds-table">
                              <thead>
                                <tr className="border-b border-slate-100">
                                  <th className="text-left py-1.5 ovds-label">
                                    Account
                                  </th>
                                  <th className="text-right py-1.5 ovds-label">
                                    Debit
                                  </th>
                                  <th className="text-right py-1.5 ovds-label">
                                    Credit
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {j.lines.map((l: any) => (
                                  <tr
                                    key={l.id}
                                    className="border-b border-slate-50 last:border-0"
                                  >
                                    <td className="py-1.5 font-medium text-slate-700">
                                      {l.account?.code} — {l.account?.name}
                                    </td>
                                    <td className="py-1.5 text-right font-semibold text-[var(--pro-azure)]">
                                      {l.debit > 0 ? fmt(l.debit) : '—'}
                                    </td>
                                    <td className="py-1.5 text-right font-semibold text-rose-700">
                                      {l.credit > 0 ? fmt(l.credit) : '—'}
                                    </td>
                                  </tr>
                                ))}
                                <tr className="bg-white border-t border-slate-200">
                                  <td className="py-1.5 ovds-label">
                                    Totals
                                  </td>
                                  <td className="py-1.5 text-right font-semibold text-[var(--pro-azure)]">
                                    {fmt(totalDebit)}
                                  </td>
                                  <td className="py-1.5 text-right font-semibold text-rose-700">
                                    {fmt(totalCredit)}
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {!journals.length && (
                    <div className="py-16 text-center text-slate-500 text-sm border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      {jSearch || jDateFrom || jDateTo
                        ? 'No entries match your filters.'
                        : 'No journal entries yet.'}
                    </div>
                  )}
                </div>
              </div>
            )}

            {accTab === 'banks' && (
              <div className="space-y-4">
                {banks.length > 0 && (
                  <div className="ovds-grid-layout cols-4">
                    {[
                      {
                        label: 'Total Balance',
                        value: `ETB ${fmt(banks.reduce((s: number, b: any) => s + Number(b.balance), 0))}`,
                        color: 'text-[var(--pro-azure-dark)]',
                        bg: 'bg-[var(--pro-azure-50)]' },
                      {
                        label: 'Accounts',
                        value: banks.length,
                        color: 'text-[var(--pro-azure)]',
                        bg: 'bg-[var(--pro-azure-50)]' },
                      {
                        label: 'Unreconciled',
                        value: reconSummary?.totalPending ?? 0,
                        color:
                          (reconSummary?.totalPending ?? 0) > 0
                            ? 'text-amber-700'
                            : 'text-[var(--pro-azure-dark)]',
                        bg:
                          (reconSummary?.totalPending ?? 0) > 0
                            ? 'bg-amber-50'
                            : 'bg-[var(--pro-azure-50)]' },
                      {
                        label: 'Last Reconciled',
                        value: reconSummary?.lastReconciledDate
                          ? new Date(
                              reconSummary.lastReconciledDate,
                            ).toLocaleDateString()
                          : 'Never',
                        color: 'text-slate-700',
                        bg: 'bg-white' },
                    ].map((k, i) => (
                      <div
                        key={k.label}
                        className={`${k.bg} rounded-xl p-4 border border-current/10`}
                      >
                        <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                          {k.label}
                        </p>
                        <p className={`text-lg font-semibold mt-1 ${k.color}`}>
                          {k.value}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex justify-end">
                  <button
                    onClick={() => setShowBankModal(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-[var(--pro-azure)] text-white rounded-xl text-sm font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                  >
                    <Plus size={16} /> Add Bank Account
                  </button>
                </div>
                <div className="ovds-grid-layout cols-2">
                  {banks.map((b: any) => (
                    <BankAccountCard
                      key={b.id}
                      bank={b}
                      onRecordTxn={() => setTxnBank(b)}
                    />
                  ))}
                  {!banks.length && (
                    <div className="col-span-2 py-16 text-center text-slate-500 text-sm border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      No bank accounts yet.
                    </div>
                  )}
                </div>
              </div>
            )}

            {accTab === 'vendors' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="relative">
                    <Search
                      size={13}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                    />
                    <input
                      value={vendorSearch}
                      onChange={(e) => setVendorSearch(e.target.value)}
                      placeholder="Search vendors…"
                      className="pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-teal-400/20 w-56"
                    />
                  </div>
                  <button
                    onClick={() => {
                      setEditingVendor(null);
                      setShowVendorModal(true);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-[var(--pro-azure)] text-white rounded-xl text-sm font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                  >
                    <Plus size={16} /> New Vendor
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {vendors
                    .filter(
                      (v: any) =>
                        !vendorSearch ||
                        v.name
                          .toLowerCase()
                          .includes(vendorSearch.toLowerCase()) ||
                        (v.tin || '').includes(vendorSearch),
                    )
                    .map((v: any) => (
                      <div
                        key={v.id}
                        className="bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-all group"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-violet-100 rounded-xl flex items-center justify-center shrink-0">
                              <span className="text-violet-700 font-semibold text-sm">
                                {v.name.slice(0, 2).toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <h4 className="font-semibold text-slate-800 text-sm">
                                {v.name}
                              </h4>
                              {v.paymentTerms && (
                                <span className="text-[10px] font-bold text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full">
                                  {v.paymentTerms}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => {
                                setEditingVendor(v);
                                setShowVendorModal(true);
                              }}
                              className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 hover:text-slate-700 transition-colors"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={async () => {
                                if (
                                  !(await confirm({
                                    title: 'Delete vendor?',
                                    variant: 'danger',
                                    confirmLabel: 'Delete' }))
                                )
                                  return;
try {
                                  await api.delete(`/ovds/vendors/${v.id}`);
toast.success('Vendor deleted');
                                  fetchAccounting();
                                }
catch (err: any) {
                                  if (!err?.isRateLimited) toast.error('Failed to delete');
                                }
                              }}
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-600 hover:text-rose-500 transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1.5 text-xs">
                          {v.email && (
                            <div className="flex items-center gap-2 text-slate-400">
                              <Mail size={11} />
                              {v.email}
                            </div>
                          )}
                          {v.phone && (
                            <div className="flex items-center gap-2 text-slate-400">
                              <Phone size={11} />
                              {v.phone}
                            </div>
                          )}
                          {v.address && (
                            <div className="flex items-center gap-2 text-slate-400">
                              <MapPin size={11} />
                              <span className="truncate">{v.address}</span>
                            </div>
                          )}
                          {v.tin && (
                            <div className="flex items-center gap-2 text-slate-500 font-mono text-[10px]">
                              TIN: {v.tin}
                            </div>
                          )}
                        </div>
                        <div className="mt-3 pt-3 border-t border-slate-200">
                          <VendorBillSummary vendorId={v.id} />
                        </div>
                      </div>
                    ))}
                  {!vendors.length && (
                    <div className="col-span-3 py-16 text-center text-slate-500 text-sm border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      No vendors yet. Add your first vendor.
                    </div>
                  )}
                </div>
              </div>
            )}

            {accTab === 'recurring' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-400">
                    Templates for monthly entries like depreciation, rent, and
                    subscriptions. Post them with one click each period.
                  </p>
                  <button
                    onClick={() => {
                      setJournalModalIsTemplate(true);
                      setShowJournalModal(true);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-[var(--pro-azure)] text-white rounded-xl text-sm font-bold hover:bg-[var(--pro-azure-dark)] transition-all shrink-0"
                  >
                    <Plus size={16} /> New Template
                  </button>
                </div>
                <div className="space-y-3">
                  {recurringTemplates.map((t: any) => {
                    const totalDebit = (t.lines || []).reduce(
                      (s: number, l: any) => s + Number(l.debit || 0),
                      0,
                    );
const amount = totalDebit || t.totalAmount || 0;
return (
                      <div
                        key={t.id}
                        className="border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-all"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 bg-violet-50 rounded-xl flex items-center justify-center shrink-0">
                              <RefreshCw
                                size={15}
                                className="text-violet-600"
                              />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-slate-800">
                                {t.description || t.name}
                              </p>
                              <p className="text-xs text-slate-500 font-mono">
                                {t.reference} · ETB {fmt(amount)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <input
                              type="date"
                              id={`post-date-${t.id}`}
                              defaultValue={
                                new Date().toISOString().split('T')[0]
                              }
                              className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-teal-400/20"
                            />
                            <button
                              onClick={async () => {
                                const dateInput = document.getElementById(
                                  `post-date-${t.id}`,
                                ) as HTMLInputElement;
try {
                                  await api.post(
                                    `/ovds/journal-entries/recurring/${t.id}/post`,
                                    { date: dateInput.value },
                                  );
toast.success('Entry posted to journal');
                                  fetchAccounting();
                                }
catch (err: any) {
                                  toast.error(
                                    err.response?.data?.message ||
                                      'Failed to post',
                                  );
                                }
                              }}
                              className="flex items-center gap-1.5 px-4 py-1.5 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                            >
                              Post Entry
                            </button>
                            <button
                              onClick={async () => {
                                if (
                                  !(await confirm({
                                    title: 'Delete template?',
                                    variant: 'danger',
                                    confirmLabel: 'Delete' }))
                                )
                                  return;
try {
                                  await api.delete(
                                    `/ovds/journal-entries/${t.id}`,
                                  );
toast.success('Template deleted');
                                  fetchAccounting();
                                }
catch (err: any) {
                                  if (!err?.isRateLimited) toast.error('Failed to delete');
                                }
                              }}
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                        {(t.lines || []).length > 0 && (
                          <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 md:grid-cols-4 gap-2">
                            {t.lines.map((l: any) => (
                              <div key={l.id} className="text-xs">
                                <p className="font-bold text-slate-700 truncate">
                                  {l.account?.code} {l.account?.name}
                                </p>
                                <p
                                  className={
                                    l.debit > 0
                                      ? 'text-[var(--pro-azure)]'
                                      : 'text-rose-600'
                                  }
                                >
                                  {l.debit > 0
                                    ? `DR ${fmt(l.debit)}`
                                    : `CR ${fmt(l.credit)}`}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {!recurringTemplates.length && (
                    <div className="py-16 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      <RefreshCw
                        size={36}
                        className="text-slate-700 mx-auto mb-3"
                      />
                      <p className="font-bold text-slate-400 text-sm">
                        No recurring templates yet
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Create templates for monthly depreciation, rent,
                        subscriptions, etc.
                      </p>
                      <button
                        onClick={() => {
                          setJournalModalIsTemplate(true);
                          setShowJournalModal(true);
                        }}
                        className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[var(--pro-azure)] text-white rounded-xl text-sm font-bold hover:bg-[var(--pro-azure-dark)]"
                      >
                        <Plus size={14} /> Create First Template
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {accTab === 'reconcile' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-800">
                      Bank Reconciliation
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Match your GL balances against bank statements
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      fetchFinSummary();
                      fetchAccounting();
                    }}
                    className="flex items-center gap-2 p-2 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all text-slate-400"
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>

                {/* Summary KPIs */}
                <div className="ovds-grid-layout cols-4">
                  {[
                    {
                      label: 'Unreconciled Items',
                      val:
                        reconSummary?.totalPending ??
                        reconSummary?.unreconciledCount ??
                        0,
                      color: 'text-amber-600',
                      bg: 'bg-amber-50' },
                    {
                      label: 'Unreconciled Amount',
                      val: `ETB ${fmt(reconSummary?.unreconciledAmount ?? 0)}`,
                      color: 'text-[var(--pro-azure)]',
                      bg: 'bg-[var(--pro-azure-50)]' },
                    {
                      label: 'Last Reconciled',
                      val: reconSummary?.lastReconciledDate
                        ? new Date(
                            reconSummary.lastReconciledDate,
                          ).toLocaleDateString()
                        : 'Never',
                      color: 'text-[var(--pro-azure)]',
                      bg: 'bg-[var(--pro-azure-50)]' },
                    {
                      label: 'GL vs Bank Diff',
                      val: `ETB ${fmt(reconSummary?.difference ?? 0)}`,
                      color:
                        (reconSummary?.difference ?? 0) === 0
                          ? 'text-[var(--pro-azure)]'
                          : 'text-rose-600',
                      bg:
                        (reconSummary?.difference ?? 0) === 0
                          ? 'bg-[var(--pro-azure-50)]'
                          : 'bg-rose-50' },
                  ].map((s, i) => (
                    <div
                      key={s.label}
                      className={`p-5 rounded-2xl border border-slate-200 ${s.bg}`}
                    >
                      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">
                        {s.label}
                      </p>
                      <p className={`text-lg font-semibold ${s.color}`}>{s.val}</p>
                    </div>
                  ))}
                </div>

                {/* Per-bank reconciliation */}
                {banks.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                      Per-Account Reconciliation
                    </p>
                    {banks.map((b: any) => {
                       
                      const account = accountBalances?.accounts?.find(
                          (a: any) =>
                            a.bankAccountId === b.id ||
                            a.name
                              ?.toLowerCase()
                              .includes(b.name?.toLowerCase()),
                        )?.balance ??
                        b.balance ??
                        0;
return (
                        <div
                          key={b.id}
                          className="bg-white border border-slate-200 rounded-xl p-5"
                        >
                          <div className="flex items-center justify-between gap-4 flex-wrap">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-[var(--pro-azure-100)] rounded-xl flex items-center justify-center shrink-0">
                                <Landmark size={16} className="text-[var(--pro-azure)]" />
                              </div>
                              <div>
                                <p className="font-semibold text-slate-800 text-sm">
                                  {b.name}
                                </p>
                                <p className="ovds-caption">
                                  {b.bankName} · {b.accountNumber}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-6 flex-wrap">
                              <div className="text-right">
                                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                  GL Balance
                                </p>
                                <p className="text-sm font-semibold text-slate-800">
                                  ETB {fmt(Number(b.balance))}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                  Statement Balance
                                </p>
                                <input
                                  type="number"
                                  step="0.01"
                                  placeholder={fmt(Number(b.balance))}
                                  className="w-36 px-3 py-1.5 bg-white dark:bg-white border border-slate-200 dark:border-slate-200 rounded-lg text-sm font-medium text-right text-slate-800 dark:text-slate-700 outline-none focus:ring-2 focus:ring-teal-400/20"
                                  id={`stmt-bal-${b.id}`}
                                />
                              </div>
                              <div className="text-right">
                                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                  Difference
                                </p>
                                <p
                                  className="text-sm font-semibold text-[var(--pro-azure)]"
                                  id={`diff-${b.id}`}
                                >
                                  ETB 0.00
                                </p>
                              </div>
                              <button
                                onClick={() => {
                                  const stmtInput = document.getElementById(
                                    `stmt-bal-${b.id}`,
                                  ) as HTMLInputElement;
const diffEl = document.getElementById(
                                    `diff-${b.id}`,
                                  );
const stmt =
                                    parseFloat(stmtInput.value) ||
                                    Number(b.balance);
const diff = Number(b.balance) - stmt;
if (diffEl) {
                                    diffEl.textContent = `ETB ${fmt(Math.abs(diff))}`;
                                    diffEl.className = `text-sm font-semibold ${diff === 0 ? 'text-[var(--pro-azure)]' : 'text-rose-600'}`;
                                  }
if (diff === 0)
                                    toast.success(
                                      `${b.name} reconciled — balances match`,
                                    );
                                  else
                                    toast.error(
                                      `${b.name}: difference of ETB ${fmt(Math.abs(diff))}`,
                                    );
                                }}
                                className="flex items-center gap-2 px-4 py-2 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                              >
                                <CheckCircle2 size={13} /> Reconcile
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="bg-[var(--pro-azure-50)] border border-[var(--pro-azure-100)] rounded-xl p-5 flex items-start gap-3">
                  <Info size={16} className="text-[var(--pro-azure)] shrink-0 mt-0.5" />
                  <p className="text-sm text-[var(--pro-azure)]">
                    Enter your bank statement closing balance for each account,
                    then click Reconcile to compare against the GL. Any
                    difference indicates unrecorded transactions or timing
                    differences.
                  </p>
                </div>
              </div>
            )}

            {accTab === 'reports' && (
              <div className="space-y-5">
                <ReportsPanel />
                <PeriodManager />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Accounting Modals */}
      {showAccountModal && (
        <AccountModal
          account={editingAccount}
           companyId={selectedCompanyId ?? undefined}
           onClose={() => setShowAccountModal(false)}
           onSave={fetchAccounting}
         />
       )}
       {showJournalModal && (
         <JournalModal
           onClose={() => setShowJournalModal(false)}
           onSave={fetchAccounting}
           accounts={accounts}
           isTemplate={journalModalIsTemplate}
         />
       )}
       {showBankModal && (
         <BankModal
           onClose={() => setShowBankModal(false)}
           onSave={fetchAccounting}
         />
       )}
       {showVendorModal && (
         <VendorModal
           vendor={editingVendor}
           companyId={selectedCompanyId ?? undefined}
          onClose={() => setShowVendorModal(false)}
          onSave={fetchAccounting}
        />
      )}
      {txnBank && (
        <BankTransactionModal
          bankAccountId={txnBank.id}
          bankName={txnBank.name || txnBank.bankName || ''}
          onClose={() => setTxnBank(null)}
          onSave={fetchAccounting}
        />
      )}
      {ledgerAccount && (
        <LedgerModal
          account={ledgerAccount}
          onClose={() => setLedgerAccount(null)}
        />
      )}
);