/* eslint-disable */
// Extracted from DisasterFund.tsx — AutoGenerateModal, ImportModal
import toast from 'react-hot-toast';
import api from '../../../services/api';
import { useRef, useState } from 'react';
import { AUTO_SOURCES, BUSINESS_TYPES, BUSINESS_TYPE_DEFAULTS, CATEGORY_LABELS, currentPeriod, fmt } from './disaster-fund-components';
import { CheckCircle2, Eye, X, Zap } from 'lucide-react';
import type { FundCategory, YearComparison } from './types-and-constants';

export const AutoGenerateModal: React.FC<{
  onClose: () => void;
  onGenerated: () => void;
}> = ({ onClose, onGenerated }) => {
  const [period, setPeriod] = useState(currentPeriod());
const [businessType, setBusinessType] = useState('');
const [sources, setSources] = useState<string[]>([
    'SALARY_CONTRIBUTION',
    'LOAN_VALUE',
    'ANNUAL_SALES_REVENUE',
    'SERVICE_FEES',
  ]);
const [previewing, setPreviewing] = useState(false);
const [generating, setGenerating] = useState(false);
const [previews, setPreviews] = useState<
    | {
        category: string;
        description: string;
        baseAmount: number;
        levyAmount: number;
        source: string;
      }[]
    | null
  >(null);
const toggleSource = (key: string) =>
    setSources((prev) =>
      prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key],
    );
const applyBusinessType = (bt: string) => {
    setBusinessType(bt);
if (bt && BUSINESS_TYPE_DEFAULTS[bt])
      setSources(BUSINESS_TYPE_DEFAULTS[bt]);
    setPreviews(null);
  };
const handlePreview = async () => {
    if (!sources.length) {
      toast.error('Select at least one source');
return;
    }
    setPreviewing(true);
try {
      const res = await api.post('/disaster-fund/auto-generate', {
        period,
        sources,
        dryRun: true,
        businessType: businessType || undefined });
      setPreviews(res.data.data.previews);
if (!res.data.data.previews.length)
        toast('No activity found for the selected period and sources', {
          icon: 'ℹ️' });
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Preview failed');
    }
finally {
      setPreviewing(false);
    }
  };
const handleGenerate = async () => {
    if (!previews?.length) return;
    setGenerating(true);
try {
      const res = await api.post('/disaster-fund/auto-generate', {
        period,
        sources,
        dryRun: false,
        businessType: businessType || undefined });
toast.success(
        `${res.data.data.created} contributions generated${res.data.data.skipped > 0 ? `, ${res.data.data.skipped} skipped` : ''}`,
      );
      onGenerated();
      onClose();
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Generation failed');
    }
finally {
      setGenerating(false);
    }
  };
const totalLevy = previews?.reduce((s, p) => s + p.levyAmount, 0) ?? 0;
return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <Zap size={16} className="text-[var(--pro-azure)]" />
            <h2 className="text-base font-semibold text-slate-900">
              Auto-Generate from Business Activity
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest block mb-2">
                Period
              </label>
              <input
                value={period}
                onChange={(e) => {
                  setPeriod(e.target.value);
                  setPreviews(null);
                }}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
                placeholder="e.g. 2026-Q1 or 2026-04"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Quarterly (2026-Q1) or monthly (2026-04)
              </p>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest block mb-2">
                Business Type (optional)
              </label>
              <select
                value={businessType}
                onChange={(e) => applyBusinessType(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              >
                <option value="">All categories</option>
                {BUSINESS_TYPES.map((bt, i) => (
                  <option key={bt.key} value={bt.key}>
                    {bt.icon} {bt.label}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-slate-400 mt-1">
                Auto-selects applicable levy categories
              </p>
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                Data Sources
              </label>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setSources(AUTO_SOURCES.map((s, i) => s.key));
                    setPreviews(null);
                  }}
                  className="text-[10px] text-[var(--pro-azure)] hover:text-[var(--pro-azure)] font-bold transition-colors"
                >
                  All
                </button>
                <span className="text-slate-700">·</span>
                <button
                  onClick={() => {
                    setSources([]);
                    setPreviews(null);
                  }}
                  className="text-[10px] text-slate-400 hover:text-slate-600 font-bold transition-colors"
                >
                  None
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {AUTO_SOURCES.map((s, i) => (
                <button
                  key={s.key}
                  onClick={() => {
                    toggleSource(s.key);
                    setPreviews(null);
                  }}
                  className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all ${sources.includes(s.key) ? 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)] text-slate-900' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                  <span className="text-lg leading-none mt-0.5">{s.icon}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold truncate">{s.label}</p>
                    <p className="ovds-caption mt-0.5 leading-tight">
                      {s.desc}
                    </p>
                    <p className="text-[9px] text-slate-400 mt-0.5">
                      from {s.source}
                    </p>
                  </div>
                  {sources.includes(s.key) && (
                    <CheckCircle2
                      size={12}
                      className="text-[var(--pro-azure)] shrink-0 mt-0.5"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
          {previews !== null && (
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200">
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                  {previews.length} contributions to create
                </p>
                {previews.length > 0 && (
                  <p className="text-xs font-bold text-[var(--pro-azure)]">
                    Total levy: ETB {fmt(totalLevy)}
                  </p>
                )}
              </div>
              {previews.length === 0 ? (
                <p className="px-4 py-6 text-center text-slate-400 text-sm">
                  No activity found for this period and sources.
                </p>
              ) : (
                <div className="divide-y divide-slate-700/30 max-h-52 overflow-y-auto">
                  {previews.map((p, i) => (
                    <div key={i} className="flex items-center gap-3 px-4 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-900">
                          {CATEGORY_LABELS[p.category as FundCategory] ??
                            p.category}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate mt-0.5">
                          {p.description}
                        </p>
                        <p className="text-[9px] text-slate-400 mt-0.5">
                          Base: ETB {fmt(p.baseAmount)} · from {p.source}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold text-[var(--pro-azure)]">
                          ETB {fmt(p.levyAmount)}
                        </p>
                        <p className="ovds-caption">levy</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="flex gap-3">
            <button
              onClick={handlePreview}
              disabled={previewing || !sources.length}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-200 text-slate-900 text-sm font-bold transition-all disabled:opacity-50"
            >
              <Eye size={14} />
              {previewing ? 'Scanning...' : 'Preview'}
            </button>
            {previews !== null && previews.length > 0 && (
              <button
                onClick={handleGenerate}
                disabled={generating}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] text-white text-sm font-bold transition-all disabled:opacity-50 shadow-lg shadow-green-500/20"
              >
                <Zap size={14} />
                {generating
                  ? 'Generating...'
                  : `Generate ${previews.length} Contributions`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// -- CSV import modal ----------------------------------------------------------
export const ImportModal: React.FC<{
  onClose: () => void;
  onImported: () => void;
}> = ({ onClose, onImported }) => {
  const [csvText, setCsvText] = useState('');
const [preview, setPreview] = useState<any[]>([]);
const [importing, setImporting] = useState(false);
const [result, setResult] = useState<{
    success: number;
    failed: number;
    errors: string[];
  } | null>(null);
const [dragging, setDragging] = useState(false);
const dropRef = useRef<HTMLDivElement>(null);
const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
const file = e.dataTransfer.files[0];
if (!file) return;
const reader = new FileReader();
    reader.onload = (ev) => {
      setCsvText((ev.target?.result as string) ?? '');
      setPreview([]);
    };
    reader.readAsText(file);
  };
const TEMPLATE = `Category,Description,Base Amount,Period,Due Date,Notes
LOAN_VALUE,Q1 loan portfolio,5000000,2026-Q1,2026-04-15,
SALARY_CONTRIBUTION,March payroll,2000000,2026-Q1,
GOVERNMENT_BUDGET,Q1 budget levy,10000000,2026-Q1,2026-04-15,`;
const parse = (text: string) => {
    const lines = text
      .trim()
      .split('\n')
      .filter((l) => l.trim());
if (lines.length < 2) return [];
const headers = lines[0]
      .split(',')
      .map((h, i) => h.trim().toLowerCase().replace(/\s+/g, '_'));
return lines
      .slice(1)
      .map((line, i) => {
        const vals = line.split(',').map((v, i) => v.trim().replace(/^"|"$/g, ''));
const obj: any = {};
        headers.forEach((h, i) => {
          obj[h] = vals[i] ?? '';
        });
return {
          category: obj.category?.toUpperCase().replace(/\s+/g, '_'),
          description: obj.description || undefined,
          baseAmount: parseFloat(obj.base_amount || obj.baseamount || '0'),
          period: obj.period,
          dueDate: obj.due_date || obj.duedate || undefined,
          notes: obj.notes || undefined };
      })
      .filter((r) => r.category && r.period && !isNaN(r.baseAmount));
  };
const handleParse = () => setPreview(parse(csvText));
const handleImport = async () => {
    if (!preview.length) return;
    setImporting(true);
try {
      const res = await api.post('/disaster-fund/import-csv', {
        rows: preview });
      setResult(res.data.data);
if (res.data.data.success > 0) onImported();
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Import failed');
    }
finally {
      setImporting(false);
    }
  };
return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <h2 className="text-base font-semibold text-slate-900">
            Import Contributions from CSV
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <div className="space-y-4">
          {result ? (
            <div className="space-y-3">
              <div
                className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${result.failed === 0 ? 'bg-[var(--pro-azure-50)] border-slate-200' : 'bg-amber-50 border-amber-500/30'}`}
              >
                <CheckCircle2
                  size={16}
                  className={
                    result.failed === 0 ? 'text-[var(--pro-azure)]' : 'text-amber-600'
                  }
                />
                <p className="text-sm font-bold text-slate-900">
                  {result.success} imported successfully
                  {result.failed > 0 ? `, ${result.failed} failed` : ''}
                </p>
              </div>
              {result.errors.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-100 p-3 space-y-1">
                  {result.errors.slice(0, 5).map((e, i) => (
                    <p key={i} className="text-[11px] text-rose-600">
                      {e}
                    </p>
                  ))}
                </div>
              )}
              <button
                onClick={onClose}
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] text-white text-sm font-bold transition-all"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="ovds-caption">
                  Paste CSV data below or drag & drop a .csv file. Required
                  columns: Category, Base Amount, Period.
                </p>
                <button
                  onClick={() => setCsvText(TEMPLATE)}
                  className="text-xs text-[var(--pro-azure)] hover:text-[var(--pro-azure)] font-semibold transition-colors shrink-0"
                >
                  Load template
                </button>
              </div>
              <div
                ref={dropRef}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`relative rounded-xl border-2 border-dashed transition-all ${dragging ? 'border-[var(--pro-azure)] bg-[var(--pro-azure-50)]/60' : 'border-slate-200'}`}
              >
                {dragging && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-[var(--pro-azure-50)] z-10 pointer-events-none">
                    <p className="text-[var(--pro-azure)] font-bold text-sm">
                      Drop CSV file here
                    </p>
                  </div>
                )}
                <textarea
                  value={csvText}
                  onChange={(e) => {
                    setCsvText(e.target.value);
                    setPreview([]);
                  }}
                  rows={8}
                  className="w-full bg-transparent px-3 py-2.5 text-xs text-slate-600 font-mono focus:outline-none resize-none"
                  placeholder="Category,Description,Base Amount,Period,Due Date,Notes&#10;LOAN_VALUE,Q1 loans,5000000,2026-Q1,..."
                />
              </div>
              {preview.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                  <p className="px-4 py-2 ovds-label border-b border-slate-200">
                    {preview.length} rows parsed
                  </p>
                  <div className="overflow-x-auto max-h-40">
                    <table className="w-full text-xs ovds-table">
                      <thead>
                        <tr className="border-b border-slate-200 bg-white">
                          {[
                            'Category',
                            'Description',
                            'Base Amount',
                            'Period',
                          ].map((h, i) => (
                            <th
                              key={h}
                              className="px-3 py-2 text-left text-[10px] text-slate-400 font-bold"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {preview.slice(0, 8).map((r, i) => (
                          <tr key={i} className="border-b border-slate-100">
                            <td className="px-3 py-1.5 text-slate-600">
                              {CATEGORY_LABELS[r.category as FundCategory] ??
                                r.category}
                            </td>
                            <td className="px-3 py-1.5 text-slate-500 truncate max-w-[120px]">
                              {r.description || '—'}
                            </td>
                            <td className="px-3 py-1.5 text-[var(--pro-azure)] font-mono">
                              ETB {fmt(r.baseAmount)}
                            </td>
                            <td className="px-3 py-1.5 text-slate-500">
                              {r.period}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              <div className="flex gap-3">
                <button
                  onClick={handleParse}
                  disabled={!csvText.trim()}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-white hover:bg-white border border-slate-200 text-slate-600 text-sm font-bold transition-all disabled:opacity-40"
                >
                  Parse CSV
                </button>
                <button
                  onClick={handleImport}
                  disabled={!preview.length || importing}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] disabled:opacity-50 text-white text-sm font-semibold transition-all shadow-sm"
                >
                  {importing ? 'Importing...' : `Import ${preview.length} rows`}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// -- Multi-year comparison chart -----------------------------------------------
export const MultiYearChart: React.FC<{ data: YearComparison[] }> = ({ data }) => {
  if (!data.length)
    return <p className="text-slate-400 text-xs text-center py-6">No data.</p>;
const max = Math.max(...data.map((d, i) => d.total), 1);
return (
    <div className="space-y-3">
      {data.map((d, i) => (
        <div key={d.year} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900 w-12">{d.year}</span>
            <div className="flex gap-3 text-[10px]">
              <span className="text-[var(--pro-azure)]">R: ETB {fmt(d.remitted)}</span>
              <span className="text-amber-600">P: ETB {fmt(d.pending)}</span>
              {d.overdue > 0 && (
                <span className="text-rose-600">O: ETB {fmt(d.overdue)}</span>
              )}
              <span className="text-slate-500 font-mono">
                {d.count} records
              </span>
            </div>
          </div>
          <div className="w-full h-5 bg-slate-200 rounded-lg overflow-hidden flex">
            <div
              className="h-full bg-[var(--pro-azure-50)]0/70 transition-all"
              style={{ width: `${(d.remitted / max) * 100}%` }}
              title={`Remitted: ETB ${fmt(d.remitted)}`}
            />
            <div
              className="h-full bg-amber-500/70 transition-all"
              style={{ width: `${(d.pending / max) * 100}%` }}
              title={`Pending: ETB ${fmt(d.pending)}`}
            />
            <div
              className="h-full bg-rose-500/70 transition-all"
              style={{ width: `${(d.overdue / max) * 100}%` }}
              title={`Overdue: ETB ${fmt(d.overdue)}`}
            />
          </div>
          <div className="flex justify-between text-[9px] text-slate-400">
            <span>ETB 0</span>
            <span className="text-[var(--pro-azure)] font-mono font-bold">
              Total: ETB {fmt(d.total)}
            </span>
            <span>ETB {fmt(max)}</span>
          </div>
        </div>
      ))}
      <div className="flex gap-4 pt-1">
        {[
          ['bg-[var(--pro-azure-50)]0/70', 'Remitted'],
          ['bg-amber-500/70', 'Pending'],
          ['bg-rose-500/70', 'Overdue'],
        ].map(([cls, label]) => (
          <span
            key={label}
            className="flex items-center gap-1.5 text-[10px] text-slate-500"
          >
            <span className={`w-3 h-2 rounded-sm ${cls}`} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );}

// -- Remittance modal ----------------------------------------------------------
const PAYMENT_METHODS = [
  {
    key: 'BANK_TRANSFER',
    label: 'Bank Transfer',
    icon: '🏦',
    desc: 'CBE, Awash, Dashen, etc.' },
  {
    key: 'TELECOM',
    label: 'Ethio Telecom',
    icon: '📱',
    desc: 'CBE Birr / Telebirr' },
  {
    key: 'MOBILE_BANKING',
    label: 'Mobile Banking',
    icon: '💳',
    desc: 'HelloCash, M-Pesa, etc.' },
  { key: 'CASH', label: 'Cash', icon: '💵', desc: 'Direct cash payment' },
  { key: 'CHEQUE', label: 'Cheque', icon: '📄', desc: 'Bank cheque' },
];
