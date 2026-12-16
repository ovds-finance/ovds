/* eslint-disable */
// Extracted from Reports.tsx — TaxLiabilityTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { Amount, Card, EthTaxBadge, Icon, StatusBadge, api, formatReportCurrency } from './shared-imports';
import { Link } from 'react-router-dom';

const TaxLiabilityTab: React.FC<{ currency: string; companyId?: string }> = ({ currency, companyId }) => {
  const [vatData, setVatData] = React.useState<any>(null);
  const [billsData, setBillsData] = React.useState<any[]>([]);
  const [bitData, setBitData] = React.useState<any>(null);
  const [drrfData, setDrrfData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const fmt = (n: number) => formatReportCurrency(n, currency);

  React.useEffect(() => {
    setLoading(true);
    const cq = companyId ? `?companyId=${companyId}` : '';
    const currentYear = new Date().getFullYear();
    const currentPeriod = new Date().toISOString().slice(0, 7);
    Promise.all([
      api.get(`/vat/summary${cq}`).catch(() => ({ data: null })),
      api.get(`/ovds/bills${cq}`).catch(() => ({ data: { data: [] } })),
      api.get(`/tax/income-tax/${currentYear}`, { headers: { 'x-background': '1' } } as any).catch(() => ({ data: null })),
      api.get(`/tax/drrf-levies/${currentPeriod}`, { headers: { 'x-background': '1' } } as any).catch(() => ({ data: null })),
    ]).then(([vatRes, billsRes, bitRes, drrfRes]) => {
      setVatData(vatRes.data?.data || vatRes.data);
      const raw = billsRes.data?.data;
      setBillsData(Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : []);
      setBitData(bitRes.data?.data ?? bitRes.data);
      setDrrfData(drrfRes.data?.data ?? drrfRes.data);
    }).finally(() => setLoading(false));
  }, [companyId]);

  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const vatPayable = vatData?.netPayable ?? 0;
  // WHT: 3% on unpaid bills ≥ thresholds per Proclamation 1395/2025
  const totalWht = billsData
    .filter(b => b.status !== 'PAID')
    .filter(b => (b.category === 'SERVICE' && Number(b.amount || 0) >= 10000) || (b.category === 'GOODS' && Number(b.amount || 0) >= 20000))
    .reduce((s: number, b: any) => s + Number(b.amount || 0) * 0.03, 0);
  const overdueBills = billsData.filter((b: any) => b.status === 'OVERDUE' || (b.status === 'PENDING' && new Date(b.dueDate) < now));
  const bitPayable = bitData?.taxPayable ?? 0;
  const drrfPayable = drrfData?.totalLevy ?? 0;

  // Next deadlines — use last day of the month (not hardcoded 30th which breaks in Feb)
  const vatDeadline = new Date(now.getFullYear(), now.getMonth() + 2, 0); // last day of next month
  const whtDeadline = new Date(now.getFullYear(), now.getMonth() + 2, 0);
  const daysToVat = Math.ceil((vatDeadline.getTime() - now.getTime()) / 86400000);
  const OBLIGATIONS = [
    {
      label: 'VAT Payable (Output − Input)',
      amount: Math.max(0, vatPayable),
      refund: vatPayable < 0 ? Math.abs(vatPayable) : 0,
      deadline: vatDeadline.toLocaleDateString('en-ET'),
      daysLeft: daysToVat,
      color: 'text-[var(--pro-azure-dark)]',
      bg: 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)]',
      link: '/tax/vat',
      linkLabel: 'File VAT Return' },
    {
      label: 'WHT Unremitted (3% on bills)',
      amount: totalWht,
      refund: 0,
      deadline: whtDeadline.toLocaleDateString('en-ET'),
      daysLeft: daysToVat,
      color: 'text-amber-700',
      bg: 'bg-amber-50 border-amber-200',
      link: '/purchases/bills',
      linkLabel: 'View Bills' },
    {
      label: 'DRRF Levy (current period)',
      amount: drrfPayable,
      refund: 0,
      deadline: '10th of next month',
      daysLeft: null,
      color: 'text-orange-700',
      bg: 'bg-orange-50 border-orange-200',
      link: '/disaster-fund',
      linkLabel: 'View DRRF' },
    {
      label: `Business Income Tax — FY ${now.getFullYear() - 1}/${now.getFullYear()}`,
      amount: bitPayable,
      refund: 0,
      deadline: `Nov 7, ${now.getFullYear()}`,
      daysLeft: null,
      color: 'text-violet-700',
      bg: 'bg-violet-50 border-violet-200',
      link: '/tax/business-income',
      linkLabel: bitPayable > 0 ? 'File BIT' : 'Calculate BIT' },
  ];
  const totalLiability = OBLIGATIONS.reduce((s, o) => s + o.amount, 0);
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Tax Liability Dashboard</h2>
          <p className="text-xs text-slate-500 mt-0.5">Consolidated view of all outstanding tax obligations — {currentMonth}</p>
        </div>
        <a href="https://etax.mor.gov.et" target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-2 px-4 py-2 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all shadow-sm">
          <Icon name="ARROW_UP_RIGHT" size={13} /> eTax Portal
        </a>
      </div>

      {/* Total liability summary */}
      <div className="ovds-widget-card p-5 flex items-center justify-between flex-wrap gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Total Outstanding Tax Liability</p>
          <p className="ovds-hero-title tabular-nums">
            <Amount value={totalLiability} currency={currency} />
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">VAT + WHT + DRRF + BIT estimate</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-center px-4 border-l border-slate-100 dark:border-slate-800">
            <p className="text-[10px] text-slate-400 uppercase tracking-wider">Next Deadline</p>
            <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{daysToVat}d</p>
            <p className="ovds-caption">VAT return</p>
          </div>
          <div className="text-center px-4 border-l border-slate-100 dark:border-slate-800">
            <p className="text-[10px] text-slate-400 uppercase tracking-wider">Overdue Bills</p>
            <p className="text-lg font-bold text-rose-600 dark:text-rose-400">{overdueBills.length}</p>
            <p className="ovds-caption">bills</p>
          </div>
        </div>
      </div>

      {/* Obligation cards */}
      <div className="ovds-grid-layout cols-4">
        {OBLIGATIONS.map(o => (
          <Card key={o.label} className={`p-5 flex flex-col justify-between border-t-4 ${o.bg.split(' ')[1]}`}>
            <div>
              <div className="flex items-start justify-between mb-3">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-tight">{o.label}</p>
                {o.daysLeft !== null && (
                  <StatusBadge 
                    status={o.daysLeft <= 7 ? 'INACTIVE' : o.daysLeft <= 14 ? 'PENDING' : 'ACTIVE'} 
                    label={`${o.daysLeft}d left`} 
                  />
                )}
              </div>
              <p className={`text-2xl font-bold ${o.color}`}>
                <Amount value={o.amount} currency={currency} />
              </p>
              {o.refund > 0 && (
                <p className="text-[10px] text-[var(--pro-azure)] font-bold mt-1 flex items-center gap-1">
                  <Icon name="TREND_DOWN" size={10} /> Refund due: <Amount value={o.refund} currency={currency} />
                </p>
              )}
            </div>
            <div className="flex items-center justify-between mt-5 pt-3 border-t border-slate-50 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                <Icon name="CALENDAR" size={10} className="text-slate-400" />
                {o.deadline}
              </div>
              <Link to={o.link} className={`text-[10px] font-bold ${o.color} hover:underline flex items-center gap-0.5`}>
                {o.linkLabel} <Icon name="ARROW_UP_RIGHT" size={9} />
              </Link>
            </div>
          </Card>
        ))}
      </div>

      {/* Tax calendar */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Icon name="CALENDAR" size={14} className="text-[var(--pro-azure)]" />
            Tax Calendar — Upcoming Deadlines
          </h3>
          <EthTaxBadge type="VAT" />
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {[
            { date: `${now.getFullYear()}-${String(now.getMonth() + 2).padStart(2, '0')}-30`, label: 'Monthly VAT Return', type: 'VAT', link: '/tax/vat', urgent: daysToVat <= 7 },
            { date: `${now.getFullYear()}-${String(now.getMonth() + 2).padStart(2, '0')}-10`, label: 'DRRF Levy Remittance', type: 'DRRF', link: '/disaster-fund', urgent: false },
            { date: `${now.getFullYear()}-${String(now.getMonth() + 2).padStart(2, '0')}-30`, label: 'WHT remit to MoR', type: 'WHT', link: '/purchases/bills', urgent: daysToVat <= 7 },
            { date: `${now.getFullYear()}-11-07`, label: 'Business Income Tax Annual Filing', type: 'BIT', link: '/tax/business-income', urgent: false },
            { date: `${now.getFullYear()}-03-31`, label: 'Annual VAT Reconciliation', type: 'VAT', link: '/tax/vat', urgent: false },
          ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()).map((item, i) => {
            const d = new Date(item.date);
            const days = Math.ceil((d.getTime() - now.getTime()) / 86400000);
            const isPast = days < 0;
            return (
              <div key={i} className={`flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/30 ${item.urgent ? 'bg-rose-50/30 dark:bg-rose-900/5' : ''}`}>
                <div className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 border ${isPast ? 'bg-white border-slate-200 text-slate-400' : item.urgent ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)] text-[var(--pro-azure)]'}`}>
                  <span className="text-[10px] font-bold uppercase">{isPast ? 'Past' : 'In'}</span>
                  <span className="text-sm font-black leading-none">{isPast ? '—' : days}</span>
                  {!isPast && <span className="text-[8px] font-bold uppercase">Days</span>}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-white truncate">{item.label}</p>
                  <p className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <Icon name="CLOCK" size={9} />
                    {d.toLocaleDateString('en-ET', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                  </p>
                </div>
                <StatusBadge 
                  status={item.type === 'VAT' ? 'ACTIVE' : item.type === 'DRRF' ? 'PENDING' : 'INACTIVE'} 
                  label={item.type} 
                />
                <Link to={item.link} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all">
                  <Icon name="ARROW_UP_RIGHT" size={14} />
                </Link>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};

// -- Sales Tax Summary Tab -----------------------------------------------------

export default TaxLiabilityTab;
