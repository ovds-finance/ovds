/**
 * ScheduleCTax.tsx — Unified Schedule C Business Income Tax Declaration form.
 *
 * Single UI component serving all 6 form variants:
 *   Sector Based / Consolidated × General & Commercial / Bank / Insurance
 *
 * Section 1 (Taxpayer Information), Section 3 (Certification), Section 4
 * (Office Use Only) are identical across all variants. Section 2 (Tax
 * Declaration line items) renders dynamically based on the selected sector's
 * line definitions, with dynamic line-number mapping.
 *
 * Computed (read-only) lines are auto-calculated via exact santim arithmetic.
 */

import { AppPage } from '@ovds/ui';
import {
  SCHEDULE_C_SECTORS,
  SCHEDULE_C_FORM_TYPES,
  getScheduleCLinesForSector,
  initScheduleCLines,
  emptyScheduleCLineValue,
  etbToCents,
  centsToEtb,
  computeScheduleC,
  validateScheduleC,
  createEmptyScheduleCDeclaration,
  type ScheduleCSector,
  type ScheduleCFormType,
  type ScheduleCDeclaration,
  type ScheduleCLineValue,
} from '@ovds/ui';
import React, { useState, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';

import api from '../services/api';

const CURRENT_YEAR = new Date().getFullYear();
const FILING_DEADLINE = `November 7, ${CURRENT_YEAR}`;

const fmt = (n: number) =>
  new Intl.NumberFormat('en-ET', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

const fmtCents = (cents: number) => fmt(cents / 100);

const GROUP_LABELS: Record<string, string> = {
  INCOME:   'Income',
  EXPENSE:  'Expenses',
  TOTAL:    'Profit / Loss',
  TAX:      'Tax Calculation',
  CREDIT:   'Credits & Payments',
  REFUND:   'Refunds',
};

// ════════════════════════════════════════════════════════════════════════════════
// Taxpayer Info Field definitions (Section 1)
// ════════════════════════════════════════════════════════════════════════════════

const TAXPAYER_FIELDS: Array<{
  key: keyof ScheduleCDeclaration['taxpayerInfo'];
  label: string;
  placeholder?: string;
  type?: string;
}> = [
  { key: 'taxpayerName',      label: '1. Taxpayer\'s Company Name / Name, Father\'s Name, Grandfather\'s Name', placeholder: 'Enter full legal name' },
  { key: 'region',            label: '2a. Region', placeholder: 'e.g. Addis Ababa' },
  { key: 'zone',              label: '2b. Zone / K-Ketema', placeholder: 'e.g. Bole' },
  { key: 'woreda',            label: '2c. Woreda', placeholder: '' },
  { key: 'kebele',            label: '2d. Kebele / Farmers Association', placeholder: '' },
  { key: 'houseNumber',       label: '2e. House Number', placeholder: '' },
  { key: 'tin',               label: '3. Taxpayer Identification Number (TIN)', placeholder: 'Enter TIN' },
  { key: 'taxAccountNumber',  label: '4. Tax Account Number', placeholder: '' },
  { key: 'taxCenter',         label: '5. Tax Center', placeholder: '' },
  { key: 'telephone',         label: '6. Telephone Number', placeholder: '' },
  { key: 'email',             label: '7a. E-Mail Address', placeholder: '', type: 'email' },
  { key: 'fax',               label: '7b. Fax Number', placeholder: '' },
  { key: 'year',              label: '8. For the Year of', placeholder: String(CURRENT_YEAR) },
  { key: 'documentNumber',    label: 'Document Number (Official Use Only)', placeholder: '' },
  { key: 'pageOf',            label: 'Page (Frame 1301)', placeholder: '1 of __' },
];

// ════════════════════════════════════════════════════════════════════════════════
// Line value input (single line row)
// ════════════════════════════════════════════════════════════════════════════════

type LineRowProps = {
  line: ScheduleCLineValue;
  onChange: (masterLine: number, etb: string) => void;
  isComputed: boolean;
};

const LineRow: React.FC<LineRowProps> = ({ line, onChange, isComputed }) => {
  const etbValue = line.valueCents === 0 ? '' : centsToEtb(line.valueCents).toFixed(2);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/,/g, '');
    const cents = raw === '' ? 0 : etbToCents(raw);
    onChange(line.masterLine, raw);
  };

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-slate-50 dark:border-slate-800/50 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
          {line.formLine}
        </p>
        <p className="text-sm text-slate-800 dark:text-slate-200 truncate">
          {line.description}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {line.computed ? (
          <span className="text-sm font-bold font-mono text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)] tabular-nums">
            ETB {fmtCents(line.valueCents)}
          </span>
        ) : (
          <input
            type="text"
            value={etbValue}
            onChange={handleChange}
            placeholder="0.00"
            className="w-40 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-mono text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-[var(--pro-azure)]/20 text-right tabular-nums"
          />
        )}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════════
// Grouped line section (Section 2)
// ════════════════════════════════════════════════════════════════════════════════

type LineGroupProps = {
  group: string;
  lines: ScheduleCLineValue[];
  onChange: (masterLine: number, etb: string) => void;
};

const LineGroup: React.FC<LineGroupProps> = ({ group, lines, onChange }) => {
  const computedLines = lines.filter(l => l.computed);
  const userLines = lines.filter(l => !l.computed);

  return (
    <div className="ovds-widget-card overflow-hidden">
      <div className="px-4 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {GROUP_LABELS[group] ?? group}
        </p>
      </div>
      <div className="divide-y divide-slate-50 dark:divide-slate-800/60">
        {userLines.map(l => (
          <LineRow key={l.masterLine} line={l} onChange={onChange} isComputed={false} />
        ))}
        {computedLines.length > 0 && (
          <div className="border-t border-slate-200 dark:border-slate-700 bg-amber-50 dark:bg-amber-950/10">
            {computedLines.map(l => (
              <LineRow key={l.masterLine} line={l} onChange={onChange} isComputed={true} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════════
// Main component
// ════════════════════════════════════════════════════════════════════════════════

const ScheduleCTax: React.FC = () => {
  // -- Variant state ----------------------------------------------------------
  const [sector, setSector] = useState<ScheduleCSector>('GENERAL_COMMERCIAL');
  const [formType, setFormType] = useState<ScheduleCFormType>('SECTOR_BASED');
  const [year, setYear] = useState(String(CURRENT_YEAR));

  // -- Line values (masterLine -> valueCents) ---------------------------------
  const [lines, setLines] = useState<Record<number, ScheduleCLineValue>>(
    initScheduleCLines('GENERAL_COMMERCIAL')
  );

  // -- Taxpayer info ----------------------------------------------------------
  const [taxpayerInfo, setTaxpayerInfo] = useState({
    taxpayerName: '',
    region: '',
    zone: '',
    woreda: '',
    kebele: '',
    houseNumber: '',
    tin: '',
    taxAccountNumber: '',
    taxCenter: '',
    telephone: '',
    email: '',
    fax: '',
    year: String(CURRENT_YEAR),
    documentNumber: '',
    pageOf: '',
  });

  // -- Computation ------------------------------------------------------------
  const [computation, setComputation] = useState<ReturnType<typeof computeScheduleC> | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);

  // -- Load existing declaration -----------------------------------------------
  const loadDeclaration = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/tax/schedule-c/${year}/${sector}/${formType}`);
      const data = res.data?.data;
      if (data) {
        setTaxpayerInfo(data.taxpayerInfo);
        // Convert lines from Record<string, ...> to Record<number, ...>
        const loadedLines: Record<number, ScheduleCLineValue> = {};
        for (const [key, value] of Object.entries(data.lines)) {
          loadedLines[Number(key)] = value as ScheduleCLineValue;
        }
        setLines(loadedLines);
        // Recompute
        const declaration: ScheduleCDeclaration = {
          id: data.id,
          companyId: '',
          sector,
          formType,
          year: Number(year),
          taxpayerInfo: data.taxpayerInfo,
          lines: loadedLines,
          status: data.status,
        };
        const comp = computeScheduleC(declaration);
        setComputation(comp);
        toast.success('Declaration loaded');
      } else {
        toast('No existing declaration found for this variant', { icon: 'ℹ️' });
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed to load declaration');
    } finally {
      setLoading(false);
    }
  }, [year, sector, formType]);

  // -- Handle line value change -----------------------------------------------
  const resetLines = useCallback((sec: ScheduleCSector, yr: string) => {
    const newLines = initScheduleCLines(sec);
    setLines(newLines);
    setComputation(null);
    setValidationErrors([]);
    setTaxpayerInfo(prev => ({ ...prev, year: yr }));
  }, []);

  // -- Handle line value change -----------------------------------------------
  const handleLineChange = useCallback((masterLine: number, etb: string) => {
    const valueCents = etb === '' ? 0 : etbToCents(etb);
    setLines(prev => {
      const existing = prev[masterLine];
      if (!existing) return prev;
      const next = { ...prev, [masterLine]: { ...existing, valueCents } };
      return next;
    });

    // Recompute
    const declaration: ScheduleCDeclaration = {
      companyId: '',
      sector,
      formType,
      year: Number(year),
      taxpayerInfo,
      lines,
      status: 'DRAFT',
    };
    // We need updated lines for computation — use the next state
    const updatedDeclaration: ScheduleCDeclaration = {
      ...declaration,
      lines: {
        ...lines,
        [masterLine]: { ...lines[masterLine]!, valueCents },
      },
    };
    const comp = computeScheduleC(updatedDeclaration);
    setComputation(comp);

    // Only validate on explicit blur-like changes (not every keystroke)
    // Full validation happens on submit
  }, [sector, formType, year, taxpayerInfo, lines]);

  // -- Handle taxpayer info change --------------------------------------------
  const handleTaxpayerChange = useCallback((key: string, value: string) => {
    setTaxpayerInfo(prev => ({ ...prev, [key]: value }));
  }, []);

  // -- Handle variant change --------------------------------------------------
  const handleVariantChange = useCallback((sec: ScheduleCSector, ft: ScheduleCFormType) => {
    setSector(sec);
    setFormType(ft);
    resetLines(sec, taxpayerInfo.year);
  }, [taxpayerInfo.year, resetLines]);

  // -- Handle year change -----------------------------------------------------
  const handleYearChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const y = e.target.value;
    setYear(y);
    handleTaxpayerChange('year', y);
    resetLines(sector, y);
  }, [sector, resetLines]);

  // -- Submit -----------------------------------------------------------------
  const handleSubmit = async () => {
    const payload = {
      year: Number(year),
      sector,
      formType,
      taxpayerInfo,
      lines,
      status: 'DRAFT' as const,
    };

    // Validate using shared logic before sending
    const declarationForValidation: ScheduleCDeclaration = {
      id: undefined,
      companyId: '',
      sector,
      formType,
      year: Number(year),
      taxpayerInfo,
      lines,
      status: 'DRAFT',
    };
    const errors = validateScheduleC(declarationForValidation);
    setValidationErrors(errors);

    if (errors.length > 0) {
      toast.error(`${errors.length} validation error(s). Please fix before submitting.`);
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/tax/schedule-c', payload);
      toast.success('Schedule C declaration saved as DRAFT');
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  // -- Submit to MoR (FILED) ----------------------------------------------------
  const handleSubmitToMoR = async () => {
    const payload = {
      year: Number(year),
      sector,
      formType,
      taxpayerInfo,
      lines,
      status: 'FILED' as const,
    };

    // Validate using shared logic before sending
    const declarationForValidation: ScheduleCDeclaration = {
      id: undefined,
      companyId: '',
      sector,
      formType,
      year: Number(year),
      taxpayerInfo,
      lines,
      status: 'FILED',
    };
    const errors = validateScheduleC(declarationForValidation);
    setValidationErrors(errors);

    if (errors.length > 0) {
      toast.error(`${errors.length} validation error(s). Please fix before submitting.`);
      return;
    }

    setSubmitting(true);
    try {
      await api.post(`/tax/schedule-c/${year}/${sector}/${formType}/submit`, payload);
      toast.success('Schedule C declaration submitted to MoR');
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Submission to MoR failed');
    } finally {
      setSubmitting(false);
    }
  };

  // -- Get lines grouped by sector --------------------------------------------
  const sectorLines = useMemo(() => getScheduleCLinesForSector(sector), [sector]);
  const sectorInfo = SCHEDULE_C_SECTORS.find(s => s.key === sector)!;

  // Group lines by their `group` property for display
  const groupedLines = useMemo(() => {
    const groups: Record<string, ScheduleCLineValue[]> = {};
    for (const def of sectorLines) {
      const group = def.group ?? 'TOTAL';
      if (!groups[group]) groups[group] = [];
      const line = lines[def.masterLine] ?? emptyScheduleCLineValue(sector, def.masterLine);
      groups[group].push(line);
    }
    return groups;
  }, [sectorLines, lines, sector]);

  // -- Computed totals for display --------------------------------------------
  const comp = computation;

  return (
    <AppPage
      title="Schedule C — Business Income Tax Declaration"
      subtitle={`Ministry of Revenue · ${sectorInfo.label} · ${formType === 'SECTOR_BASED' ? 'Sector Based' : 'Consolidated'} · Proclamation No. 1395/2025 · Filing deadline: ${FILING_DEADLINE}`}
      icon={<span className="text-white text-xs font-bold">C</span>}
      iconBg="bg-amber-500"
      crumbs={[
        { label: 'Tax & Compliance', to: '/tax/dashboard' },
        { label: 'Schedule C — BIT Declaration' },
      ]}
    >
      {/* Variant selector banner */}
      <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 mb-6">
        <div className="flex flex-wrap items-center gap-4 mb-3">
          <div>
            <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-1">Sector</p>
            <div className="flex gap-2">
              {SCHEDULE_C_SECTORS.map(s => (
                <button
                  key={s.key}
                  onClick={() => handleVariantChange(s.key, formType)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    sector === s.key
                      ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-600'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-amber-300'
                  }`}
                >
                  {s.shortLabel}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-1">Form Type</p>
            <div className="flex gap-2">
              {SCHEDULE_C_FORM_TYPES.map(ft => (
                <button
                  key={ft.key}
                  onClick={() => handleVariantChange(sector, ft.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    formType === ft.key
                      ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-600'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-amber-300'
                  }`}
                >
                  {ft.label}
                </button>
              ))}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
              Line numbers auto-map per sector
            </div>
            <button
              onClick={loadDeclaration}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg text-xs font-bold border bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-amber-300 disabled:opacity-50 transition-colors"
            >
              {loading ? 'Loading…' : 'Load'}
            </button>
          </div>
        </div>

        {/* Validation errors */}
        {validationErrors.length > 0 && (
          <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800 rounded-lg p-3 mt-3">
            <p className="text-xs font-bold text-rose-800 dark:text-rose-300 mb-1">Validation Errors</p>
            <ul className="text-xs text-rose-600 dark:text-rose-400 list-disc list-inside space-y-1">
              {validationErrors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════════════════════════
         SECTION 1 — Taxpayer Information
      ═════════════════════════════════════════════════════════════════════════════ */}
      <div className="ovds-widget-card overflow-hidden mb-6">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
          <span className="text-amber-600 dark:text-amber-400">1</span>
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Section 1 — Taxpayer Information</h3>
        </div>
        <div className="p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {TAXPAYER_FIELDS.map(f => {
              const isOfficialUse = f.key === 'documentNumber' || f.key === 'pageOf';
              return (
                <div key={f.key}>
                  <label className={`text-[10px] font-bold block mb-1 ${isOfficialUse ? 'text-slate-400 dark:text-slate-500' : 'text-slate-500 dark:text-slate-400'} uppercase tracking-wider`}>
                    {f.label}
                  </label>
                  <input
                    type={f.type ?? 'text'}
                    value={taxpayerInfo[f.key]}
                    onChange={e => handleTaxpayerChange(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    className={`w-full px-3 py-2 bg-white dark:bg-slate-800 border rounded-lg text-sm ${isOfficialUse ? 'border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400' : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'} outline-none focus:ring-2 focus:ring-[var(--pro-azure)]/20`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════════════════
         SECTION 2 — Tax Declaration (dynamic line items)
      ═════════════════════════════════════════════════════════════════════════════ */}
      <div className="ovds-widget-card overflow-hidden mb-6">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
          <span className="text-amber-600 dark:text-amber-400">2</span>
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Section 2 — Tax Declaration ({sectorInfo.label})
          </h3>
          <span className="ml-auto text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-2 py-0.5 rounded">
            Form lines {sectorInfo.formLineStart}–{sectorInfo.formLineEnd}
          </span>
        </div>
        <div className="p-4">
          <p className="text-[10px] text-slate-400 dark:text-slate-500 mb-4">
            Computed lines (amber background) are auto-calculated. Enter values only in white rows.
          </p>
          {Object.entries(groupedLines).map(([groupName, groupLines]) => (
            <LineGroup
              key={groupName}
              group={groupName}
              lines={groupLines}
              onChange={handleLineChange}
            />
          ))}
        </div>
      </div>

      {/* Computed totals summary */}
      {comp && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Total Income</p>
            <p className="text-lg font-bold text-slate-800 dark:text-slate-200 tabular-nums">ETB {fmtCents(comp.totalIncomeCents)}</p>
          </div>
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Total Expenses</p>
            <p className="text-lg font-bold text-slate-800 dark:text-slate-200 tabular-nums">ETB {fmtCents(comp.totalExpensesCents)}</p>
          </div>
          <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
            <p className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase mb-1">Net Tax Due / Refundable</p>
            <p className={`text-xl font-bold tabular-nums ${comp.netTaxDueCents >= 0 ? 'text-rose-700 dark:text-rose-400' : 'text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)]'}`}>
              ETB {fmtCents(Math.abs(comp.netTaxDueCents))}
            </p>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════════════
         SECTION 3 — Taxpayer Certification
      ═════════════════════════════════════════════════════════════════════════════ */}
      <div className="ovds-widget-card overflow-hidden mb-6">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Section 3 — Taxpayer Certification</h3>
        </div>
        <div className="p-5 space-y-4">
          <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 mb-3">
              <strong>Declaration:</strong> I declare that the above declaration and all information provided herewith
              is correct & complete to the best of my knowledge & belief. I understand that any misrepresentation is
              punishable under the appropriate tax law and penal code.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">Authorized Agent Name</label>
                <input type="text" className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[var(--pro-azure)]/20" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">Signature</label>
                <input type="text" className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[var(--pro-azure)]/20" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">Date</label>
                <input type="date" className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[var(--pro-azure)]/20" />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 pt-4">
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Taxpayer Seal:</p>
            <input type="text" className="flex-1 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[var(--pro-azure)]/20" placeholder="Seal imprint or stamp" />
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════════════════
         SECTION 4 — Office Use Only
      ═════════════════════════════════════════════════════════════════════════════ */}
      <div className="ovds-widget-card overflow-hidden mb-6">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Section 4 — For Office Use Only</h3>
        </div>
        <div className="p-5">
          <table className="w-full text-sm">
            <tbody>
              {[
                { label: "Cashier's Name and Signature", key: 'cashier' },
                { label: 'Authorized Tax Office', key: 'office' },
                { label: 'Amount of Payment', key: 'amount' },
                { label: 'Receipt Number', key: 'receipt' },
                { label: 'Date of Payment', key: 'date' },
                { label: 'Name (Signature)', key: 'name' },
                { label: 'Check Number', key: 'check' },
                { label: 'Date', key: 'date2' },
              ].map((f, i) => (
                <tr key={f.key} className="border-b border-slate-50 dark:border-slate-800/50 last:border-0">
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300 w-1/3">{f.label}</td>
                  <td className="px-4 py-3">
                    <input type="text" className="w-full bg-transparent border-none focus:ring-0 text-slate-600 dark:text-slate-300" placeholder="—" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Submit actions */}
      <div className="flex items-center justify-between gap-4">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Drafts are saved locally. Submit to file with the MoR e-Tax Portal. Deadline: {FILING_DEADLINE}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex items-center gap-2 px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-semibold disabled:opacity-50 transition-colors"
          >
            {submitting ? (
              <span className="w-4 h-4 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" />
            ) : null}
            {submitting ? 'Saving…' : 'Save as Draft'}
          </button>
          <button
            onClick={handleSubmitToMoR}
            disabled={submitting}
            className="flex items-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-bold disabled:opacity-50 transition-all"
          >
            {submitting ? (
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : null}
            {submitting ? 'Submitting…' : 'Submit to MoR'}
          </button>
        </div>
      </div>
    </AppPage>
  );
};

export default ScheduleCTax;
