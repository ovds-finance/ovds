/* eslint-disable */
// Extracted from Reports.tsx — SaftExportTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { AlertTriangle, BookOpen, Briefcase, Database, Receipt, Shield, api, downloadBlob, toast } from './shared-imports';

const SaftExportTab: React.FC<{ companyId?: string }> = ({ companyId }) => {
  const [year, setYear]         = React.useState(new Date().getFullYear());
  const [exporting, setExporting] = React.useState(false);

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - i);

  const handleExport = async () => {
    setExporting(true);
    try {
      const q = new URLSearchParams({ year: String(year) });
      if (companyId) q.set('companyId', companyId);
      const res = await api.get(`/ovds/reports/saft-export?${q}`, { responseType: 'blob' });
      downloadBlob(new Blob([res.data], { type: 'application/json' }), `saft-${year}-${companyId ?? 'company'}.json`);
      toast.success(`SAF-T file for ${year} downloaded`);
    } catch {
      toast.error('SAF-T export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header info */}
      <div className="p-5 bg-[var(--pro-azure-50)] border border-[var(--pro-azure-100)] rounded-xl">
        <div className="flex items-start gap-3">
          <Database size={18} className="text-[var(--pro-azure)] mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold text-[var(--pro-azure-dark)]">SAF-T (Standard Audit File for Tax)</p>
            <p className="text-xs text-[var(--pro-azure-dark)] mt-1 leading-relaxed">
              The SAF-T file provides ERCA auditors and external reviewers a structured JSON export of
              your complete accounting records — chart of accounts, journal entries, sales invoices,
              purchase bills, customers, and suppliers — for a given fiscal year.
            </p>
            <p className="text-xs text-[var(--pro-azure)] mt-2 font-medium">
              Covers: General Ledger · Sales Invoices · Purchase Bills · Customers · Suppliers
            </p>
          </div>
        </div>
      </div>

      {/* Year selector + export */}
      <div className="ovds-widget-card p-5 space-y-4">
        <p className="ovds-card-title">Export SAF-T File</p>

        <div className="flex items-center gap-4 flex-wrap">
          <div>
            <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest block mb-1.5">Fiscal Year</label>
            <select
              value={year}
              onChange={e => setYear(Number(e.target.value))}
              className="px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-300 outline-none hover:border-blue-300 transition-colors"
            >
              {yearOptions.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div className="pt-5">
            <button
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-500 hover:bg-teal-600 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors"
            >
              <Database size={14} />
              {exporting ? 'Generating…' : `Export SAF-T for ${year}`}
            </button>
          </div>
        </div>

        <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
          <p>• The file is delivered as <strong>JSON</strong> (SAF-T 1.0 schema)</p>
          <p>• Ethiopian fiscal year: 8 July {year} — 7 July {year + 1}</p>
          <p>• Journal entries include debit/credit amounts per account and VAT type</p>
          <p>• For large datasets the export is capped at 5,000 journal entries and 5,000 invoices/bills</p>
        </div>
      </div>

      {/* What's included */}
      <div className="ovds-grid-layout cols-2 gap-sm">
        {[
          {
            icon: <BookOpen size={14} />,
            title: 'General Ledger',
            desc: 'All POSTED journal entries with line-level debit/credit and account codes',
            color: 'text-violet-600 bg-violet-50',
          },
          {
            icon: <Receipt size={14} />,
            title: 'Sales Invoices',
            desc: 'All invoices with customer, amount, VAT, date and status',
            color: 'text-[var(--pro-azure)] bg-[var(--pro-azure-50)]',
          },
          {
            icon: <Briefcase size={14} />,
            title: 'Purchase Bills',
            desc: 'All bills with vendor, amount, VAT, date and status',
            color: 'text-amber-600 bg-amber-50',
          },
          {
            icon: <Shield size={14} />,
            title: 'Master Files',
            desc: 'Chart of accounts, customers (with TIN), and suppliers (with TIN)',
            color: 'text-[var(--pro-azure)] bg-[var(--pro-azure-50)]',
          },
        ].map(item => (
          <div key={item.title} className="ovds-widget-card p-4 flex items-start gap-3">
            <div className={`p-2 rounded-lg ${item.color} shrink-0`}>{item.icon}</div>
            <div>
              <p className="text-[12px] font-bold text-slate-800 dark:text-slate-100">{item.title}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Compliance note */}
      <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-700 rounded-xl">
        <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
        <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
          <strong>MoR compliance note:</strong> Ethiopian tax law requires businesses to retain accounting records for
          <strong> 10 years</strong>. The SAF-T export is intended for audit support and submission to MoR on request.
          It does not replace formal ERCA eTax filings (VAT return, BIT declaration). Keep the downloaded file
          in a secure, tamper-evident location.
        </p>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// IFRS 10 — Group Consolidation Tab
// ══════════════════════════════════════════════════════════════════════════════

export default SaftExportTab;
