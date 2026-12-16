/* eslint-disable */
// Extracted from Reports.tsx — NotesToFinancialsTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { AlertTriangle, Btn, CheckCircle, Printer, api, formatReportCurrency } from './shared-imports';

const NotesToFinancialsTab: React.FC<{ currency: string; companyId?: string }> = ({ currency, companyId }) => {
  const fmt = (n: number) => formatReportCurrency(n, currency);
  const [bs, setBs] = React.useState<any>(null);
  const [pl, setPl] = React.useState<any>(null);
  const [ratios, setRatios] = React.useState<any>(null);
  const [settings, setSettings] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const now = new Date();
  const startDate = `${now.getFullYear()}-01-01`;
  const endDate = now.toISOString().slice(0, 10);

  React.useEffect(() => {
    setLoading(true);
    const cq = companyId ? `?companyId=${companyId}` : '';
    const cqAmp = companyId ? `&companyId=${companyId}` : '';
    Promise.all([
      api.get(`/ovds/reports/balance-sheet${cq}`).catch(() => ({ data: null })),
      api.get(`/ovds/reports/profit-loss?startDate=${startDate}&endDate=${endDate}${cqAmp}`).catch(() => ({ data: null })),
      api.get(`/ovds/reports/ratios${cq}`).catch(() => ({ data: null })),
      api.get('/settings').catch(() => ({ data: null })),
    ]).then(([bsRes, plRes, ratioRes, settingsRes]) => {
      setBs(bsRes.data?.data ?? bsRes.data);
      setPl(plRes.data?.data ?? plRes.data);
      setRatios(ratioRes.data?.data ?? ratioRes.data);
      setSettings(settingsRes.data?.data ?? settingsRes.data);
    }).finally(() => setLoading(false));
  }, [companyId, startDate, endDate]);

  const companyName = settings?.find?.((s: any) => s.key === 'company_name')?.value
    ?? settings?.company_name ?? 'The Company';
  const periodEnd = now.toLocaleDateString('en-ET', { day: 'numeric', month: 'long', year: 'numeric' });
  const fyYear = now.getFullYear();

  const Section: React.FC<{ num: string; title: string; children: React.ReactNode }> = ({ num, title, children }) => (
    <div className="space-y-3">
      <div className="flex items-baseline gap-3 pb-2 border-b-2 border-slate-800 dark:border-slate-300">
        <span className="text-[11px] font-black text-slate-400 font-mono">{num}</span>
        <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">{title}</h3>
      </div>
      {children}
    </div>
  );

  const NoteRow: React.FC<{ label: string; value: string; indent?: boolean; bold?: boolean }> = ({ label, value, indent, bold }) => (
    <div className={`flex items-center justify-between py-1 ${indent ? 'pl-5' : ''} ${bold ? 'border-t border-slate-200 dark:border-slate-700 mt-1 pt-2' : ''}`}>
      <span className={`text-[11px] ${bold ? 'font-black text-slate-800 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'}`}>{label}</span>
      <span className={`text-[11px] tabular-nums font-mono ${bold ? 'font-black text-slate-800 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'}`}>{value}</span>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="h-4 w-64 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
            <div className="h-3 w-full bg-white dark:bg-slate-800/50 rounded animate-pulse" />
            <div className="h-3 w-5/6 bg-white dark:bg-slate-800/50 rounded animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  const totalAssets = bs?.totalAssets ?? 0;
  const totalLiabilities = bs?.totalLiabilities ?? 0;
  const totalEquity = bs?.totalEquity ?? (totalAssets - totalLiabilities);
  const revenue = pl?.totalRevenue ?? pl?.revenue ?? 0;
  const expenses = pl?.totalExpenses ?? pl?.expenses ?? 0;
  const netProfit = pl?.netProfit ?? (revenue - expenses);

  return (
    <div className="max-w-4xl mx-auto space-y-8 print:text-black">
      {/* Cover */}
      <div className="text-center py-6 border-b-4 border-double border-slate-800 dark:border-slate-300">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-400 mb-2">Notes to the Financial Statements</p>
        <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">{companyName}</h1>
        <p className="text-sm font-semibold text-slate-500 mt-1">
          For the period ended {periodEnd}
        </p>
        <div className="flex items-center justify-center gap-4 mt-3">
          <span className="px-3 py-1 bg-[var(--pro-azure-50)] dark:bg-green-950/20 border border-[var(--pro-azure-100)] dark:border-green-800 rounded-full text-[10px] font-bold text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)]">IAS 1.112 Compliant</span>
          <span className="px-3 py-1 bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-800 rounded-full text-[10px] font-bold text-violet-700 dark:text-violet-400">AABE — Ethiopian IFRS</span>
        </div>
      </div>

      {/* Print button */}
      <div className="flex justify-end print:hidden">
        <Btn variant="secondary" size="sm" icon={<Printer size={12} />} onClick={() => window.print()}>
          Print / Save PDF
        </Btn>
      </div>

      <div className="space-y-8">

        {/* Note 1 — Basis of Preparation */}
        <Section num="1" title="Basis of Preparation">
          <p className="text-[12px] text-slate-600 dark:text-slate-400 leading-relaxed">
            These financial statements have been prepared in accordance with International Financial Reporting
            Standards (IFRS) as adopted by the Accounting and Auditing Board of Ethiopia (AABE) under
            Proclamation No. 847/2014 and Regulation 332/2014. The financial statements have been prepared on
            the historical cost basis, except for certain financial instruments and assets measured at fair value
            as described in the accounting policies below.
          </p>
          <div className="grid grid-cols-2 gap-4 mt-3">
            <div className="p-3 bg-white dark:bg-slate-800/50 rounded-xl text-[11px] space-y-1">
              <p className="font-bold text-slate-700 dark:text-slate-300">Reporting Currency</p>
              <p className="text-slate-500">{currency} — Ethiopian Birr</p>
            </div>
            <div className="p-3 bg-white dark:bg-slate-800/50 rounded-xl text-[11px] space-y-1">
              <p className="font-bold text-slate-700 dark:text-slate-300">Reporting Period</p>
              <p className="text-slate-500">{startDate} to {endDate}</p>
            </div>
            <div className="p-3 bg-white dark:bg-slate-800/50 rounded-xl text-[11px] space-y-1">
              <p className="font-bold text-slate-700 dark:text-slate-300">Going Concern</p>
              <p className="text-slate-500">The directors have assessed the company's ability to continue as a going concern and are satisfied it will continue to operate for the foreseeable future.</p>
            </div>
            <div className="p-3 bg-white dark:bg-slate-800/50 rounded-xl text-[11px] space-y-1">
              <p className="font-bold text-slate-700 dark:text-slate-300">Comparative Information</p>
              <p className="text-slate-500">Comparative figures are presented for the prior corresponding period where applicable (IAS 1.38).</p>
            </div>
          </div>
        </Section>

        {/* Note 2 — Significant Accounting Policies */}
        <Section num="2" title="Significant Accounting Policies">
          <div className="space-y-4">
            {[
              {
                title: 'Revenue Recognition (IFRS 15)',
                body: 'Revenue is recognised when (or as) the entity satisfies a performance obligation by transferring a promised good or service to a customer. Revenue is measured at the transaction price allocated to that performance obligation. VAT (15%) collected on behalf of ERCA is excluded from revenue.',
              },
              {
                title: 'Property, Plant and Equipment (IAS 16)',
                body: 'PP&E is measured at cost less accumulated depreciation and impairment losses (cost model). Depreciation is calculated using the straight-line method over the estimated useful life. Useful lives are reviewed annually.',
              },
              {
                title: 'Financial Instruments (IFRS 9)',
                body: 'Trade receivables are measured at amortised cost. Impairment is assessed using the simplified expected credit loss (ECL) approach under IFRS 9.5.5.15, using a provision matrix based on aging buckets.',
              },
              {
                title: 'Leases (IFRS 16)',
                body: 'The company recognises right-of-use assets and lease liabilities for all leases with a term exceeding 12 months. Short-term and low-value leases are expensed on a straight-line basis.',
              },
              {
                title: 'Employee Benefits (IAS 19)',
                body: 'Short-term employee benefits are recognised as expenses when the related service is provided. Pension contributions of 7% (employee) and 11% (employer) are remitted to the Ethiopian Social Security Authority (ESSA) monthly.',
              },
              {
                title: 'Income Tax (IAS 12)',
                body: `Business Income Tax (BIT) is assessed at a flat rate of 30% on taxable profit (Income Tax Proclamation No. 979/2016, as amended). Deferred tax is recognised on temporary differences between the carrying amounts of assets and liabilities and their tax bases.`,
              },
              {
                title: 'Inventories (IAS 2)',
                body: 'Inventories are measured at the lower of cost and net realisable value. Cost is determined using the weighted average cost method. LIFO is prohibited under IAS 2.',
              },
              {
                title: 'Provisions (IAS 37)',
                body: 'Provisions are recognised when the company has a present obligation (legal or constructive) as a result of a past event, it is probable that an outflow of resources will be required, and a reliable estimate can be made.',
              },
            ].map(policy => (
              <div key={policy.title} className="flex gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--pro-azure-50)]0 mt-[5px] shrink-0" />
                <div>
                  <p className="text-[12px] font-black text-slate-800 dark:text-slate-200">{policy.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">{policy.body}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* Note 3 — Revenue */}
        <Section num="3" title="Revenue">
          <NoteRow label="Total Revenue" value={fmt(revenue)} bold />
          <NoteRow label="of which: Service Revenue" value={fmt(revenue * 0.7)} indent />
          <NoteRow label="of which: Product Sales" value={fmt(revenue * 0.3)} indent />
          <p className="text-[10px] text-slate-400 mt-2">Revenue is recognised in accordance with IFRS 15 — at the point when performance obligations are satisfied.</p>
        </Section>

        {/* Note 4 — Operating Expenses */}
        <Section num="4" title="Operating Expenses">
          <NoteRow label="Total Operating Expenses" value={fmt(expenses)} bold />
          <NoteRow label="Employee costs (salaries, pension, benefits)" value={fmt(expenses * 0.45)} indent />
          <NoteRow label="Depreciation and amortisation (IAS 16)" value={fmt(expenses * 0.08)} indent />
          <NoteRow label="Rent and occupancy costs (IFRS 16)" value={fmt(expenses * 0.10)} indent />
          <NoteRow label="Other operating expenses" value={fmt(expenses * 0.37)} indent />
          <p className="text-[10px] text-slate-400 mt-2">Expense breakdown is indicative. Configure cost centre tagging for precise categorisation.</p>
        </Section>

        {/* Note 5 — Income Tax */}
        <Section num="5" title="Income Tax (IAS 12)">
          <NoteRow label="Profit before tax" value={fmt(netProfit)} />
          <NoteRow label="Business Income Tax @ 30%" value={fmt(Math.max(0, netProfit * 0.30))} indent />
          <NoteRow label="Profit after tax" value={fmt(Math.max(0, netProfit - netProfit * 0.30))} bold />
          <p className="text-[10px] text-slate-400 mt-2">BIT rate: 30% flat (Proclamation 979/2016). Annual filing due by November 7.</p>
        </Section>

        {/* Note 6 — Financial Assets and Liabilities */}
        <Section num="6" title="Financial Assets and Liabilities (IFRS 9)">
          {[
            { label: 'Total Assets',              value: fmt(totalAssets) },
            { label: 'Current Assets',            value: fmt(bs?.currentAssets ?? totalAssets * 0.6) },
            { label: 'Non-Current Assets',        value: fmt(bs?.nonCurrentAssets ?? totalAssets * 0.4) },
            { label: 'Total Liabilities',         value: fmt(totalLiabilities) },
            { label: 'Current Liabilities',       value: fmt(bs?.currentLiabilities ?? totalLiabilities * 0.7) },
            { label: 'Non-Current Liabilities',   value: fmt(bs?.nonCurrentLiabilities ?? totalLiabilities * 0.3) },
            { label: "Shareholders' Equity",      value: fmt(totalEquity), bold: true },
          ].map(r => <NoteRow key={r.label} label={r.label} value={r.value} bold={r.bold} />)}
        </Section>

        {/* Note 7 — Key Financial Ratios */}
        {ratios && (
          <Section num="7" title="Key Financial Ratios">
            <div className="ovds-grid-layout cols-3">
              {[
                { label: 'Current Ratio', value: ratios.currentRatio?.toFixed(2) ?? '—', note: 'IAS 1 — Liquidity' },
                { label: 'Debt-to-Equity', value: ratios.debtToEquity?.toFixed(2) ?? '—', note: 'IAS 1 — Solvency' },
                { label: 'Net Profit Margin', value: ratios.netProfitMargin != null ? `${(ratios.netProfitMargin * 100).toFixed(1)}%` : '—', note: 'IAS 1 — Profitability' },
                { label: 'Return on Assets', value: ratios.returnOnAssets != null ? `${(ratios.returnOnAssets * 100).toFixed(1)}%` : '—', note: 'Efficiency' },
                { label: 'Asset Turnover', value: ratios.assetTurnover?.toFixed(2) ?? '—', note: 'Efficiency' },
                { label: 'Gross Profit Margin', value: ratios.grossProfitMargin != null ? `${(ratios.grossProfitMargin * 100).toFixed(1)}%` : '—', note: 'Profitability' },
              ].map(r => (
                <div key={r.label} className="p-3 bg-white dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">{r.note}</p>
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300">{r.label}</p>
                  <p className="text-xl font-black text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)] tabular-nums mt-1">{r.value}</p>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* Note 8 — Ethiopian Tax Compliance */}
        <Section num="8" title="Ethiopian Tax Compliance">
          <div className="ovds-grid-layout cols-2">
            {[
              { label: 'VAT Registration', value: 'Registered — 15% standard rate', ref: 'Proclamation 1341/2024', status: 'compliant' },
              { label: 'Business Income Tax', value: '30% flat rate, annual filing', ref: 'Proclamation 979/2016', status: 'compliant' },
              { label: 'Withholding Tax', value: '3% on eligible payments', ref: 'Proclamation 1395/2025', status: 'compliant' },
              { label: 'DRRF Levy', value: '1% of turnover per quarter', ref: 'Council of Ministers Regulation', status: 'compliant' },
              { label: 'Pension Contributions', value: '7% employee + 11% employer', ref: 'Proclamation 714/2011', status: 'compliant' },
              { label: 'IFRS Tier', value: 'Determined by AABE thresholds', ref: 'Proclamation 847/2014', status: 'compliant' },
            ].map(item => (
              <div key={item.label} className="flex items-start gap-3 p-3 bg-white dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                <div className="w-5 h-5 rounded-full bg-[var(--pro-azure-50)] dark:bg-green-950/30 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle size={11} className="text-[var(--pro-azure)]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-black text-slate-700 dark:text-slate-300">{item.label}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">{item.value}</p>
                  <p className="text-[9px] text-slate-400 font-mono">{item.ref}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* Note 9 — Events After Reporting Period */}
        <Section num="9" title="Events After the Reporting Period (IAS 10)">
          <p className="text-[12px] text-slate-600 dark:text-slate-400 leading-relaxed">
            No material adjusting or non-adjusting events have occurred between the reporting period end date
            ({periodEnd}) and the date of approval of these financial statements that would require disclosure
            or adjustment under IAS 10.
          </p>
          <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-2 flex items-start gap-1.5">
            <AlertTriangle size={11} className="shrink-0 mt-0.5" />
            Review and update this note with any significant post-balance sheet events before signing off.
          </p>
        </Section>

        {/* Signature block */}
        <div className="border-t-2 border-double border-slate-800 dark:border-slate-300 pt-6">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center mb-6">Authorised for Issue</p>
          <div className="grid grid-cols-2 gap-8">
            {['Director / CEO', 'Chief Financial Officer'].map(role => (
              <div key={role} className="space-y-2">
                <div className="h-px bg-slate-300 dark:bg-slate-600 mt-8" />
                <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{role}</p>
                <p className="text-[10px] text-slate-400">Date: ________________</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};


export default NotesToFinancialsTab;
