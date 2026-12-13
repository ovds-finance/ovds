/* eslint-disable */
import React, { useState, useEffect, useCallback } from 'react';
import {
  Scale, TrendingUp, Wallet, Layers, BookOpen, BarChart3,
  ArrowUpRight, ArrowDownRight, CreditCard, Receipt, Building2,
  FileText, Briefcase, Banknote, Activity, ExternalLink,
  RefreshCw, Filter, PiggyBank, PieChart, Shield,
  Printer, Download, CheckCircle, AlertTriangle,
  AlertCircle, Clock, ChevronDown, ChevronRight,
  GitBranch, ShieldCheck, Database, TrendingDown, XCircle,
} from 'lucide-react';
import DOMPurify from 'dompurify';
import {
  useAuditLog,
  useInterval,
  usePageTitle,
  usePayrollStats,
  useErrorHandler,
} from '../hooks';
import {
  AppPage, AppTabs, AppKpi, AppTable, AppTh, AppTd, AppTr,
  Btn, Card, Icon, StatusBadge, Amount, EthTaxBadge,
  FormField, Input, Select, Modal, EmptyState, Skeleton, prompt,
} from '../components/ui';
import { useTranslation } from 'react-i18next';
import { getLocale } from '../lib/locale';
import { useAuth } from '../rbac/AuthContext';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import LivePnLWidget from '../components/livePnLWidget';
import ScheduledExportModal from '../components/scheduledExportModal';
import { DefaultTabPin } from '../components/defaultTabPin';
import { useBusiness } from '../context/businessContext';
import { downloadBlob } from '../utils/download';
import IASBUpdateBanner from '../components/iasbUpdateBanner';
import { ContextualInsight } from '@ovds/ui';
import {
  DeferredTaxTab, Ifrs15Tab, ArAgingTab, ApprovalsTab, SaftExportTab,
  ConsolidationTab, EquityChangesTab, Ifrs9EclTab, TaxLiabilityTab,
  SalesTaxSummaryTab, CustomReportBuilder, CustomerStatementTab,
  CustomerGrowthTab, NotesToFinancialsTab,
} from '../features/reports/components/tabs';
import {
  useDeferredTax, postDeferredTaxEntry,
  useIfrs15Schedule, useIfrs15ComplianceCheck,
  useArAgingFull, useApAgingFull, runDunning, postEclProvision,
  useApprovalRules, usePendingApprovals, approveRequest, rejectRequest, seedApprovalRules,
  useConsolidation,
  type DeferredTaxSummary,
  type EquityMovementStatement,
  type EclSummary,
  type Ifrs15ComplianceCheck,
  type AgingReport,
  type DunningResult,
  type ApprovalRequest,
  type ConsolidatedStatements,
} from '../services/reportsApi';
import type {
  TemporaryDifference,
  EquityMovementRow,
  EclBucket,
  PerformanceObligation,
  ContractAnalysis,
  RevenueSchedule,
  AgingItem,
  AgingBucket,
  DunningAction,
  WorkflowRule,
  SubsidiaryEntry,
  EliminationEntry,
  ConsolidatedLineItem,
  GrnItem,
  Grn,
  GrnStats,
  ThreeWayMatchResult,
} from '@ovds/features/reporting';
const formatReportCurrency = (n: number, currency: string, decimals = 2) =>
  `${currency} ${Number(n).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;

const REPORT_TABS = [
  { key: 'financial',          label: 'Financial' },
  { key: 'payroll',            label: 'Payroll' },
  { key: 'comparison',         label: 'Comparison' },
  { key: 'attendance',         label: 'Attendance' },
  { key: 'sales-tax',          label: 'Sales Tax' },
  { key: 'tax-liability',      label: 'Tax Liability' },
  { key: 'equity-changes',     label: '⚖ Equity Changes' },
  { key: 'ifrs9-ecl',          label: '🛡 IFRS 9 ECL' },
  { key: 'deferred-tax',       label: '🏛 Deferred Tax' },
  { key: 'ifrs15',             label: '📑 IFRS 15' },
  { key: 'ifrs18-mpm',         label: '📊 MPMs (IFRS 18)' },
  { key: 'ar-aging',           label: '⏳ AR Aging' },
  { key: 'approvals',          label: '✅ Approvals' },
  { key: 'notes',              label: '📋 Notes (IAS 1)' },
  { key: 'customers', label: '📄 Statements' },
  { key: 'customer-growth',    label: '📈 Growth · Market Forecast' },
  { key: 'builder',            label: '✦ Builder' },
  { key: 'consolidation',     label: '🏢 IFRS 10 Group' },
  { key: 'saft',             label: '📂 SAF-T Export' },
] as const;
type ReportTab = typeof REPORT_TABS[number]['key'];

// -- Type-param → tab key mapping (for deep-links from sidebar / IFRS Dashboard)
const TYPE_TO_TAB: Record<string, ReportTab> = {
  'bs':            'financial',
  'balance-sheet': 'financial',
  'pl':            'financial',
  'profit-loss':   'financial',
  'cf':            'financial',
  'cash-flow':     'financial',
  'trial-balance': 'financial',
  'equity':        'equity-changes',
  'equity-changes':'equity-changes',
  'ecl':           'ifrs9-ecl',
  'ifrs9':         'ifrs9-ecl',
  'ias12':         'deferred-tax',
  'deferred-tax':  'deferred-tax',
  'ifrs15':        'ifrs15',
  'revenue':       'ifrs15',
  // IFRS 18 — Management Performance Measures (MPMs)
  'ifrs18':        'ifrs18-mpm',
  'mpm':           'ifrs18-mpm',
  'ar-aging':      'ar-aging',
  'aging':         'ar-aging',
  'dunning':       'ar-aging',
  'approvals':     'approvals',
  'workflow':      'approvals',
  'notes':         'notes',
  'tax':           'tax-liability',
  'sales-tax':     'sales-tax',
  'ifrs10':        'consolidation',
  'consolidation': 'consolidation',
  'group':         'consolidation',
};

const Reports: React.FC = () => {
  usePageTitle('Reports & Market Analysis');
const { t, i18n } = useTranslation();
const { can } = useAuth();
const { selectedCompanyId } = useBusiness();
const [searchParams] = useSearchParams();

// Resolve initial tab: ?type= param wins, then pinned localStorage, then 'financial'
const [activeTab, setActiveTab] = useState<ReportTab>(() => {
  try {
    const typeParam = searchParams.get('type');
    if (typeParam && TYPE_TO_TAB[typeParam]) return TYPE_TO_TAB[typeParam];
    // Also accept ?type=equity-changes etc. directly as a tab key
    if (typeParam && REPORT_TABS.some(t => t.key === typeParam)) return typeParam as ReportTab;
    const pinned = localStorage.getItem('default_tab_reports');
    if (pinned && REPORT_TABS.some(t => t.key === pinned)) return pinned as ReportTab;
  } catch { /* ignore */ }
  return 'financial';
});
const [showScheduledExport, setShowScheduledExport] = useState(false);
const [data, setData] = useState<any>(null);
const [systemHealth, setSystemHealth] = useState<any>(null);
const [loading, setLoading] = useState(true);
const [settings, setSettings] = useState<any>(null);
const [filterYear, setFilterYear] = useState(new Date().getFullYear());
const [filterMonth, setFilterMonth] = useState(new Date().getMonth() + 1);

  // Use the shared payroll stats hook — eliminates duplicated fetch + reduce logic
  const prevMonth = filterMonth === 1 ? 12 : filterMonth - 1;
const prevYear  = filterMonth === 1 ? filterYear - 1 : filterYear;
const {
    stats: payrollStats,
    records: payroll,
    loading: payrollLoading,
    refetch: fetchPayroll } = usePayrollStats({
    year: filterYear,
    month: filterMonth,
    enabled: activeTab === 'payroll' || activeTab === 'comparison' });
const {
    stats: prevPayrollStats,
    records: prevPayroll } = usePayrollStats({
    year: prevYear,
    month: prevMonth,
    enabled: activeTab === 'payroll' || activeTab === 'comparison' });
const getMonthName = (idx: number) =>
    new Date(0, idx).toLocaleString(
      getLocale(i18n.language),
      { month: 'long' },
    );
const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
const [attRes, dashRes, settingsRes] = await Promise.all([
        api.get('/hr/attendance/reports-summary', { headers: { 'x-background': '1' } } as any),
        api.get('/dashboard/reports-summary', { headers: { 'x-background': '1' } } as any),
        api.get('/settings', { headers: { 'x-background': '1' } } as any),
      ]);
      setData({
        ...(attRes.data.data || {}),
        reimbursement: dashRes.data.data?.reimbursement });
      setSystemHealth(dashRes.data.data?.systemHealth || null);
      setSettings(settingsRes.data.data || {});
    }
catch {
      toast.error(t('msg.failed_load'));
    }
finally {
      setLoading(false);
    }
   
  }, []);
useEffect(() => {
    fetchReports();
  }, [fetchReports]);
useInterval(fetchReports, 60_000);
const handleExport = async () => {
    const year = new Date().getFullYear();
const month = new Date().getMonth() + 1;
try {
      const res = await api.get(`/payroll/export-csv/${year}/${month}`, {
        responseType: 'blob' });
      downloadBlob(res.data, `attendance_report_${year}_${month}.csv`);
    }
catch {
      toast.error(t('msg.failed_export'));
    }
  };
const downloadPayrollCSV = async (reportType: string) => {
    try {
      const res = await api.get(
        `/payroll/export-csv/${filterYear}/${filterMonth}`,
        { responseType: 'blob' },
      );
      downloadBlob(res.data, `${reportType}_${filterYear}_${filterMonth}.csv`);
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error(t('msg.failed_export'));
    }
  };
const printPayrollReport = (
    title: string,
    rows: string[][],
    headers: string[],
  ) => {
    const w = window.open('', '_blank');
if (!w) return;
const tableRows = rows
      .map((r, i) => `<tr>${r.map((c, i) => `<td>${c}</td>`).join('')}</tr>`)
      .join('');
    w.document.write(`<!DOCTYPE html><html><head><title>${title}</title>
    <style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,sans-serif;padding:32px;color:#1e293b;font-size:11px}
    h1{font-size:16px;font-weight:900;color:#444444;margin-bottom:4px}h2{font-size:10px;color:#64748b;margin-bottom:20px}
    table{width:100%;border-collapse:collapse;margin-top:12px}th{background:#f8fafc;padding:7px 10px;text-align:left;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#64748b;border-bottom:2px solid #e2e8f0}
    td{padding:6px 10px;border-bottom:1px solid #f1f5f9;font-size:10px}tr:hover td{background:#f8fafc}
    .footer{margin-top:24px;font-size:9px;color:#94a3b8;text-align:right}</style></head><body>
    <h1>Ovds ovds</h1>
    <h2>${title} — ${getMonthName(filterMonth - 1)} ${filterYear}</h2>
    <table><thead><tr>${headers.map((h, i) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${tableRows}</tbody></table>
    <div class="footer">Generated: ${new Date().toLocaleString()} · Ovds ovds · Full IFRS · Proclamation No. 1341/2024 (VAT)</div>
    </body></html>`);
    w.document.close();
    w.print();
    w.addEventListener('afterprint', () => w.close());
  };

  // Payroll aggregations — from usePayrollStats hook (only APPROVED/PAID/FINALIZED)
  const currency = settings?.ovds_base_currency || 'ETB';
const approvedPayroll = payroll.filter((p: any) =>
    ['APPROVED', 'PAID', 'FINALIZED'].includes(p.status ?? ''),
  );
  // Use hook stats for totals (avoids duplicated reduce logic)
  const totalGross           = payrollStats.totalGross;
const totalNet             = payrollStats.totalNet;
const totalPension         = payrollStats.totalPension;
const totalTax             = payrollStats.totalTax;
const totalLoans           = payrollStats.totalLoans;
const totalEmployerPension = payrollStats.totalEmployerPension;
const byDept = approvedPayroll.reduce(
    (acc, p) => {
      const d = p.departmentName || 'Unknown';
if (!acc[d]) acc[d] = { count: 0, gross: 0, pension: 0, tax: 0, net: 0 };
      acc[d].count++;
      acc[d].gross += p.grossTotal ?? 0;
      acc[d].pension += p.employeePension ?? 0;
      acc[d].tax += p.incomeTax ?? 0;
      acc[d].net += p.calculatedSalary ?? 0;
return acc;
    },
    {} as Record<string, any>,
  );
const bySubsidiary = approvedPayroll.reduce(
    (acc, p) => {
      const s = p.subsidiary || 'Direct Operations';
if (!acc[s]) acc[s] = { count: 0, gross: 0, pension: 0, tax: 0, net: 0 };
      acc[s].count++;
      acc[s].gross += p.grossTotal ?? 0;
      acc[s].pension += p.employeePension ?? 0;
      acc[s].tax += p.incomeTax ?? 0;
      acc[s].net += p.calculatedSalary ?? 0;
return acc;
    },
    {} as Record<string, any>,
  );

  // Compute real rates from 7-day attendance stats
  const rates = React.useMemo(() => {
    if (!data?.attendanceStats?.length)
      return { present: 0, late: 0, absent: 0 };
const totals = data.attendanceStats.reduce(
      (acc: any, s: any) => ({
        present: acc.present + s.present,
        late: acc.late + s.late,
        absent: acc.absent + s.absent }),
      { present: 0, late: 0, absent: 0 },
    );
const grand = totals.present + totals.late + totals.absent || 1;
return {
      present: Math.round((totals.present / grand) * 100),
      late: Math.round((totals.late / grand) * 100),
      absent: Math.round((totals.absent / grand) * 100) };
  }, [data]);
if (loading && activeTab === 'attendance') {
    return (
      <div className="space-y-5 animate-in fade-in duration-300">
        <Skeleton.StatsRow count={4} />
        <Skeleton.Table rows={6} cols={5} />
      </div>
    );
  }
return (
    <AppPage
      title="Reports Center"
      subtitle="Reports Center · IFRS compliance · Payroll analysis · Operational visibility · Business Intelligence & Analytics · Market Forecast · Revenue · Growth · Strategic Insights · Competitive Landscape"
      icon={<BarChart3 size={18} />}
      actions={
        <Btn onClick={() => setShowScheduledExport(true)} variant="secondary" icon={<Icon name="CALENDAR" size={14} />}>
          Schedule Export
        </Btn>
      }
    >
      <div className="space-y-6 pb-12">

        {/* Tab Navigation */}
        <div className="flex items-center justify-between flex-wrap gap-4 bg-white dark:bg-slate-900/60 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm backdrop-blur-sm sticky top-0 z-20">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-0.5">
            {REPORT_TABS.map(t => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key as ReportTab)}
                className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap flex items-center gap-2 ${
                  activeTab === t.key 
                  ? 'bg-[var(--pro-azure)] text-white shadow-lg shadow-green-500/30 scale-105 z-10' 
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

      {/* Live P&L widget — shown on financial tab */}
      {activeTab === 'financial' && (
        <>
          <LivePnLWidget currency={currency} />
          {/* IASB strip — high-impact updates only, gated on reports:read */}
          {can('reports:read') && <IASBUpdateBanner variant="strip" filterByImpact="high" />}
          {!loading && data && (
            <ContextualInsight
              variant={
                (data.reimbursement?.pending ?? 0) > 0 ? 'warning'
                : systemHealth?.status === 'healthy' ? 'positive'
                : 'info'
              }
              text={
                (data.reimbursement?.pending ?? 0) > 0
                  ? `${data.reimbursement.pending} reimbursement request${data.reimbursement.pending > 1 ? 's' : ''} pending approval.`
                  : systemHealth?.status === 'healthy'
                    ? 'All financial systems are healthy. Reports are up to date.'
                    : 'Financial data loaded. Use the tabs above to explore payroll, attendance, and comparison reports.'
              }
            />
          )}
        </>
      )}

      {/* -- IFRS Financial Statements — shown on financial tab -- */}
      {activeTab === 'financial' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">IFRS Financial Statements</p>
              <span className="text-[10px] font-medium text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] bg-[var(--pro-azure-50)] dark:bg-green-950/30 px-2 py-0.5 rounded-full uppercase tracking-wider">Full IFRS · IAS 1</span>
            </div>
            {/* PDF export dropdown */}
            <div className="flex items-center gap-2">
              {(['balance-sheet', 'profit-loss', 'cash-flow', 'trial-balance'] as const).map(type => (
                <a
                  key={type}
                  href={`/api/ovds/reports/export-pdf?report=${type}${selectedCompanyId ? `&companyId=${selectedCompanyId}` : ''}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:border-rose-300 hover:text-rose-600 transition-all"
                  title={`Download ${type.replace(/-/g, ' ')} PDF`}
                >
                  <Download size={9} />
                  {type === 'balance-sheet' ? 'BS' : type === 'profit-loss' ? 'P&L' : type === 'cash-flow' ? 'CF' : 'TB'}
                  .pdf
                </a>
              ))}
              <a
                href={`/api/ovds/reports/export-pdf?report=profit-loss${selectedCompanyId ? `&companyId=${selectedCompanyId}` : ''}&startDate=${new Date().getFullYear()}-01-01&endDate=${new Date().toISOString().slice(0,10)}`}
                className="sr-only"
                aria-hidden
              />
            </div>
          </div>
          <div className="ovds-grid-layout cols-auto" style={{ '--grid-col-min': '200px' } as React.CSSProperties}>
            {[
              { label: 'Statement of Financial Position', sub: 'IAS 1.54 · Balance Sheet', icon: <Scale size={18} />, color: 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] bg-[var(--pro-azure-50)] dark:bg-green-950/30 border-[var(--pro-azure-100)] dark:border-green-900', tab: 'financial' as ReportTab, pdfType: 'balance-sheet' },
              { label: 'Statement of Comprehensive Income', sub: 'IAS 1.81A · P&L', icon: <TrendingUp size={18} />, color: 'text-[var(--pro-azure-dark)] bg-[var(--pro-azure-50)] dark:bg-green-950/30 border-[var(--pro-azure-100)] dark:border-green-900', tab: 'financial' as ReportTab, pdfType: 'profit-loss' },
              { label: 'Statement of Cash Flows', sub: 'IAS 7 · Indirect Method', icon: <Wallet size={18} />, color: 'text-teal-700 bg-teal-50 dark:bg-teal-950/30 border-teal-200 dark:border-teal-900', tab: 'financial' as ReportTab, pdfType: 'cash-flow' },
              { label: 'Statement of Changes in Equity', sub: 'IAS 1.106 · Equity Movements', icon: <Layers size={18} />, color: 'text-violet-700 bg-violet-50 dark:bg-violet-950/30 border-violet-200 dark:border-violet-900', tab: 'equity-changes' as ReportTab, pdfType: null },
              { label: 'Notes to Financial Statements', sub: 'IAS 1.112 · Disclosures', icon: <BookOpen size={18} />, color: 'text-slate-700 bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700', tab: 'notes' as ReportTab, pdfType: null },
            ].map(r => (
              <div key={r.label} className={`flex flex-col gap-2 p-4 rounded-2xl border transition-all hover:shadow-md hover:-translate-y-0.5 ${r.color}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className={r.color.split(' ')[0]}>{r.icon}</div>
                  {r.pdfType && (
                    <a
                      href={`/api/ovds/reports/export-pdf?report=${r.pdfType}${selectedCompanyId ? `&companyId=${selectedCompanyId}` : ''}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="opacity-0 group-hover:opacity-100 flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-white/60 hover:bg-white border border-current/20 transition-all"
                      title="Download PDF"
                    >
                      <Download size={8} /> PDF
                    </a>
                  )}
                </div>
                <button className="text-left" onClick={() => setActiveTab(r.tab)}>
                  <p className="text-xs font-semibold leading-tight">{r.label}</p>
                  <p className="text-[9px] opacity-70 leading-tight mt-0.5">{r.sub}</p>
                </button>
              </div>
            ))}
          </div>
          <div className="ovds-grid-layout cols-4 gap-sm">
            {[
              { label: 'Trial Balance', sub: 'IAS 1 · Debit = Credit', icon: <BarChart3 size={16} />, color: 'text-violet-600', tab: 'financial' as ReportTab, pdfType: 'trial-balance' },
              { label: 'AR Aging', sub: 'IFRS 7.36 · Credit Risk', icon: <ArrowUpRight size={16} />, color: 'text-amber-600', tab: 'financial' as ReportTab, pdfType: null },
              { label: 'AP Aging', sub: 'IAS 1.54 · Payables', icon: <ArrowDownRight size={16} />, color: 'text-rose-600', tab: 'financial' as ReportTab, pdfType: null },
              { label: 'Expense Summary', sub: 'IAS 1 · Operating Costs', icon: <CreditCard size={16} />, color: 'text-orange-600', tab: 'financial' as ReportTab, pdfType: null },
            ].map(r => (
              <div key={r.label}
                className="flex items-center gap-3 p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm transition-all">
                <span className={r.color}>{r.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{r.label}</p>
                  <p className="ovds-caption">{r.sub}</p>
                </div>
                {r.pdfType && (
                  <a
                    href={`/api/ovds/reports/export-pdf?report=${r.pdfType}${selectedCompanyId ? `&companyId=${selectedCompanyId}` : ''}`}
                    target="_blank" rel="noopener noreferrer"
                    className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition-all"
                    title="Download PDF"
                  >
                    <Download size={8} /> PDF
                  </a>
                )}
              </div>
            ))}
          </div>

          {/* -- Operational Reports — Income vs Expense, General Ledger, Sales, CRM -- */}
          <div>
            <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-3">Operational & CRM Reports</p>
            <div className="ovds-grid-layout cols-4 gap-sm">
              {([
                { label: 'Income vs Expense', sub: 'Monthly revenue vs costs', icon: <TrendingUp size={15} />, color: 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]', bg: 'bg-[var(--pro-azure-50)] dark:bg-green-950/30', tab: 'financial' as ReportTab },
                { label: 'General Ledger', sub: 'All journal lines by account', icon: <BookOpen size={15} />, color: 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]', bg: 'bg-[var(--pro-azure-50)] dark:bg-green-950/30', tab: 'financial' as ReportTab },
                { label: 'Sale Summary', sub: 'Revenue by customer & period', icon: <Receipt size={15} />, color: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-teal-950/30', tab: 'financial' as ReportTab },
                { label: 'Customer Growth', sub: 'New customers over time', icon: <Building2 size={15} />, color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-50 dark:bg-violet-950/30', tab: 'customer-growth' as ReportTab },
                { label: 'Customer Statement', sub: 'Invoices, payments, balance', icon: <FileText size={15} />, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/30', tab: 'customers' as ReportTab },
                { label: 'Employee Summary', sub: 'Headcount & payroll by dept', icon: <Briefcase size={15} />, color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-950/30', tab: 'payroll' as ReportTab },
                { label: 'Payroll Summary', sub: 'Gross, deductions, net by dept', icon: <Banknote size={15} />, color: 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]', bg: 'bg-[var(--pro-azure-50)] dark:bg-green-950/30', tab: 'payroll' as ReportTab },
                { label: 'Attendance Summary', sub: 'Present, absent, late by dept', icon: <Activity size={15} />, color: 'text-sky-600 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-sky-950/30', tab: 'attendance' as ReportTab },
              ] as const).map(r => (
                <button
                  key={r.label}
                  onClick={() => setActiveTab(r.tab)}
                  className={`flex items-center gap-3 p-3.5 ${r.bg} border border-current/10 rounded-xl hover:shadow-sm hover:-translate-y-0.5 transition-all text-left w-full`}
                >
                  <span className={r.color}>{r.icon}</span>
                  <div>
                    <p className={`text-xs font-bold ${r.color}`}>{r.label}</p>
                    <p className="ovds-caption">{r.sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* -- PAYROLL REPORTS TAB -- */}
      {activeTab === 'payroll' && (
        <div className="space-y-8">
          {/* Payroll Reports Header */}
          <div className="bg-[var(--pro-azure-50)] dark:bg-green-950/30 border border-[var(--pro-azure-100)] dark:border-green-800 rounded-xl p-4 flex items-center gap-4">
            <div className="w-10 h-10 bg-[var(--pro-azure-100)] dark:bg-green-900/40 rounded-xl flex items-center justify-center shrink-0">
              <TrendingUp size={18} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[var(--pro-azure-dark)] dark:text-green-200">Payroll Reports — {getMonthName(filterMonth - 1)} {filterYear}</p>
              <p className="text-xs text-[var(--pro-azure)]/70 dark:text-[var(--pro-azure-light)]/70">Generate pay slips, department summaries, PF reports, and tax deduction statements</p>
            </div>
            <Link to="/hr/payroll-administration" className="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] text-white rounded-lg text-xs font-bold hover:bg-[var(--pro-azure-dark)] shrink-0">
              Payroll Admin <ExternalLink size={11} />
            </Link>
          </div>.
          {/* Filter bar */}
          <div className="ovds-widget-card p-4 flex flex-wrap gap-4 items-end transition-colors">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                Year
              </label>
              <select
                value={filterYear}
                onChange={(e) => setFilterYear(Number(e.target.value))}
                className="px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold dark:text-slate-200 focus:ring-2 focus:ring-teal-400/20"
              >
                {Array.from(
                  { length: 5 },
                  (_, i) => new Date().getFullYear() - 2 + i,
                ).map((y, i) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                Month
              </label>
              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(Number(e.target.value))}
                className="px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold dark:text-slate-200 focus:ring-2 focus:ring-teal-400/20"
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {getMonthName(i)}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={fetchPayroll}
              disabled={payrollLoading}
              className="flex items-center gap-2 px-5 py-2 bg-[var(--pro-azure)] text-white rounded-xl text-sm font-bold hover:bg-[var(--pro-azure-dark)] disabled:opacity-50 transition-all"
            >
              {payrollLoading ? (
                <RefreshCw size={14} className="animate-spin" />
              ) : (
                <Filter size={14} />
              )}{' '}
              Apply
            </button>
          </div>

          {/* Summary cards */}
          <div className="ovds-grid-layout cols-auto" style={{ '--grid-col-min': '150px' } as React.CSSProperties}>
            {[
              {
                label: 'Employees',
                value: String(payroll.length),
                color: 'text-slate-800 dark:text-slate-200',
                bg: 'bg-white dark:bg-slate-800/60' },
              {
                label: 'Gross Total',
                value: `${currency} ${totalGross.toLocaleString()}`,
                color: 'text-slate-700 dark:text-slate-200',
                bg: 'bg-white dark:bg-slate-800/60' },
              {
                label: 'Pension (7%)',
                value: `${currency} ${totalPension.toLocaleString()}`,
                color: 'text-violet-700 dark:text-violet-400',
                bg: 'bg-violet-50 dark:bg-violet-950/40' },
              {
                label: 'Income Tax',
                value: `${currency} ${totalTax.toLocaleString()}`,
                color: 'text-rose-700 dark:text-rose-400',
                bg: 'bg-rose-50 dark:bg-rose-950/40' },
              {
                label: 'Loan Deductions',
                value: `${currency} ${totalLoans.toLocaleString()}`,
                color: 'text-amber-700 dark:text-amber-400',
                bg: 'bg-amber-50 dark:bg-amber-950/40' },
              {
                label: 'Net Pay',
                value: `${currency} ${totalNet.toLocaleString()}`,
                color: 'text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)]',
                bg: 'bg-[var(--pro-azure-50)] dark:bg-green-950/40' },
            ].map((s, i) => (
              <div
                key={s.label}
                className={`${s.bg} rounded-2xl border border-slate-200 dark:border-slate-700 p-3 transition-colors`}
              >
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  {s.label}
                </p>
                <p className={`text-sm font-semibold mt-1 ${s.color}`}>
                  {payrollLoading ? '—' : s.value}
                </p>
              </div>
            ))}
          </div>

          {/* Report cards grid */}
          <div className="ovds-grid-layout cols-3">
            {/* Pay Slip Report */}
            <div className="ovds-widget-card overflow-hidden transition-colors">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-3">
                <FileText size={16} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Pay Slip Report
                  </p>
                  <p className="ovds-caption">
                    Bulk salary slips for all employees
                  </p>
                </div>
              </div>
              <div className="p-4 space-y-3">
                <p className="ovds-caption">
                  Generate individual pay slips for all {payroll.length}{' '}
                  employees for {getMonthName(filterMonth - 1)} {filterYear}.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      printPayrollReport(
                        'Pay Slip Report',
                        payroll.map((p, i) => [
                          p.employeeIdCode,
                          `${p.firstName} ${p.lastName}`,
                          p.departmentName,
                          `${currency} ${(p.grossTotal ?? 0).toLocaleString()}`,
                          `${currency} ${(p.employeePension ?? 0).toLocaleString()}`,
                          `${currency} ${(p.incomeTax ?? 0).toLocaleString()}`,
                          `${currency} ${p.calculatedSalary.toLocaleString()}`,
                        ]),
                        [
                          'ID',
                          'Name',
                          'Dept',
                          'Gross',
                          'Pension',
                          'Tax',
                          'Net Pay',
                        ],
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure-50)]0 dark:bg-slate-800 text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] dark:hover:bg-slate-700 transition-all"
                  >
                    <Printer size={12} /> Print PDF
                  </button>
                  <button
                    onClick={() => downloadPayrollCSV('payslip_report')}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                  >
                    <Download size={12} /> CSV
                  </button>
                </div>
              </div>
            </div>

            {/* Department Summary */}
            <div className="ovds-widget-card overflow-hidden transition-colors">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-3">
                <Building2 size={16} className="text-[var(--pro-azure)]" />
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Department Summary
                  </p>
                  <p className="ovds-caption">
                    Earnings & deductions by department
                  </p>
                </div>
              </div>
              <div className="p-4 space-y-2 max-h-48 overflow-y-auto">
                {Object.entries(byDept).map(([dept, d]: [string, any]) => (
                  <div
                    key={dept}
                    className="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-0"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-700">{dept}</p>
                      <p className="ovds-caption">
                        {d.count} employees
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-[var(--pro-azure-dark)]">
                        {currency} {d.net.toLocaleString()}
                      </p>
                      <p className="ovds-caption">net pay</p>
                    </div>
                  </div>
                ))}
                {!Object.keys(byDept).length && (
                  <p className="text-xs text-slate-400 italic py-4 text-center">
                    No data for selected period
                  </p>
                )}
              </div>
              <div className="px-4 pb-4">
                <button
                  onClick={() =>
                    printPayrollReport(
                      'Department Summary',
                      Object.entries(byDept).map(([dept, d]: [string, any]) => [
                        dept,
                        String(d.count),
                        `${currency} ${d.gross.toLocaleString()}`,
                        `${currency} ${d.pension.toLocaleString()}`,
                        `${currency} ${d.tax.toLocaleString()}`,
                        `${currency} ${d.net.toLocaleString()}`,
                      ]),
                      [
                        'Department',
                        'Employees',
                        'Gross',
                        'Pension',
                        'Tax',
                        'Net Pay',
                      ],
                    )
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                >
                  <Printer size={12} /> Print Report
                </button>
              </div>
            </div>

            {/* Provident Fund Report */}
            <div className="ovds-widget-card overflow-hidden transition-colors">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-3">
                <PiggyBank size={16} className="text-violet-600" />
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Provident Fund Report
                  </p>
                  <p className="ovds-caption">
                    GPF/NPS contributions summary
                  </p>
                </div>
              </div>
              <div className="p-4 space-y-3">
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">
                      Employee Pension (7%)
                    </span>
                    <span className="font-semibold text-violet-700">
                      {currency} {totalPension.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">
                      Employer Pension (11%)
                    </span>
                    <span className="font-semibold text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
                      {currency} {totalEmployerPension.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="font-bold text-slate-700">
                      Total PF Contribution
                    </span>
                    <span className="font-semibold text-slate-900">
                      {currency}{' '}
                      {(totalPension + totalEmployerPension).toLocaleString()}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() =>
                    printPayrollReport(
                      'Provident Fund Report',
                      payroll.map((p, i) => [
                        p.employeeIdCode,
                        `${p.firstName} ${p.lastName}`,
                        p.departmentName,
                        `${currency} ${(p.grossTotal ?? 0).toLocaleString()}`,
                        `${currency} ${(p.employeePension ?? 0).toLocaleString()}`,
                        `${currency} ${(p.employerPension ?? 0).toLocaleString()}`,
                        `${currency} ${((p.employeePension ?? 0) + (p.employerPension ?? 0)).toLocaleString()}`,
                      ]),
                      [
                        'ID',
                        'Name',
                        'Dept',
                        'Gross',
                        'Emp Pension',
                        'Employer Pension',
                        'Total PF',
                      ],
                    )
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                >
                  <Printer size={12} /> Print PF Report
                </button>
              </div>
            </div>

            {/* Income Tax Deduction Statement */}
            <div className="ovds-widget-card overflow-hidden transition-colors">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-3">
                <CreditCard size={16} className="text-rose-600" />
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Income Tax Deduction Statement
                  </p>
                  <p className="ovds-caption">
                    PAYE tax deducted per employee
                  </p>
                </div>
              </div>
              <div className="p-4 space-y-3">
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Total PAYE Deducted</span>
                    <span className="font-semibold text-rose-700">
                      {currency} {totalTax.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Employees Taxed</span>
                    <span className="font-semibold text-slate-800">
                      {payroll.filter((p) => (p.incomeTax ?? 0) > 0).length}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">
                      Tax-Exempt (≤ETB 600)
                    </span>
                    <span className="font-semibold text-[var(--pro-azure-dark)]">
                      {payroll.filter((p) => (p.incomeTax ?? 0) === 0).length}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      printPayrollReport(
                        'Income Tax Deduction Statement',
                        payroll.map((p, i) => {
                          const taxable =
                            (p.grossTotal ?? 0) - (p.employeePension ?? 0);
const bracket =
                            taxable <= 2000
                              ? '0%'
                              : taxable <= 4000
                                ? '15%'
                                : taxable <= 7000
                                  ? '20%'
                                  : taxable <= 10000
                                    ? '25%'
                                    : taxable <= 14000
                                      ? '30%'
                                      : '35%';
return [
                            p.employeeIdCode,
                            `${p.firstName} ${p.lastName}`,
                            `${currency} ${(p.grossTotal ?? 0).toLocaleString()}`,
                            `${currency} ${taxable.toLocaleString()}`,
                            bracket,
                            `${currency} ${(p.incomeTax ?? 0).toLocaleString()}`,
                          ];
                        }),
                        [
                          'ID',
                          'Name',
                          'Gross',
                          'Taxable Income',
                          'Bracket',
                          'Tax',
                        ],
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-bold hover:bg-rose-700 transition-all"
                  >
                    <Printer size={12} /> Print
                  </button>
                  <button
                    onClick={() => downloadPayrollCSV('income_tax_statement')}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition-all"
                  >
                    <Download size={12} /> CSV
                  </button>
                </div>
              </div>
            </div>

            {/* Monthly Bank Advice */}
            <div className="ovds-widget-card overflow-hidden transition-colors">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-3">
                <Banknote size={16} className="text-[var(--pro-azure)]" />
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Monthly Bank Advice
                  </p>
                  <p className="ovds-caption">
                    Net salary disbursement list
                  </p>
                </div>
              </div>
              <div className="p-4 space-y-3">
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Total Disbursement</span>
                    <span className="font-semibold text-[var(--pro-azure-dark)]">
                      {currency} {totalNet.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">Employees</span>
                    <span className="font-semibold text-slate-800">
                      {payroll.length}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      printPayrollReport(
                        'Monthly Bank Advice',
                        payroll.map((p, i) => [
                          String(i + 1),
                          p.employeeIdCode,
                          `${p.firstName} ${p.lastName}`,
                          p.departmentName,
                          `${currency} ${p.calculatedSalary.toLocaleString()}`,
                        ]),
                        ['#', 'Employee ID', 'Name', 'Department', 'Net Pay'],
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                  >
                    <Printer size={12} /> Print
                  </button>
                  <button
                    onClick={() => {
                      const header =
                        'Employee ID,Name,Department,Net Pay (ETB)\n';
const rows = payroll
                        .map(
                          (p) =>
                            `${p.employeeIdCode},"${p.firstName} ${p.lastName}","${p.departmentName}",${p.calculatedSalary}`,
                        )
                        .join('\n');
                      downloadBlob(
                        new Blob([header + rows], { type: 'text/csv' }),
                        `bank_advice_${filterYear}_${filterMonth}.csv`,
                      );
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition-all"
                  >
                    <Download size={12} /> CSV
                  </button>
                </div>
              </div>
            </div>

            {/* Salary Summary Report */}
            <div className="ovds-widget-card overflow-hidden transition-colors">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-3">
                <BarChart3 size={16} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Salary Summary Report
                  </p>
                  <p className="ovds-caption">
                    Total earnings & deductions statement
                  </p>
                </div>
              </div>
              <div className="p-4 space-y-2 text-xs">
                {[
                  {
                    label: 'Total Gross Pay',
                    value: `${currency} ${totalGross.toLocaleString()}`,
                    color: 'text-slate-800' },
                  {
                    label: 'Total Pension',
                    value: `${currency} ${totalPension.toLocaleString()}`,
                    color: 'text-violet-700' },
                  {
                    label: 'Total Income Tax',
                    value: `${currency} ${totalTax.toLocaleString()}`,
                    color: 'text-rose-700' },
                  {
                    label: 'Total Loan Deductions',
                    value: `${currency} ${totalLoans.toLocaleString()}`,
                    color: 'text-amber-700' },
                  {
                    label: 'Total Net Pay',
                    value: `${currency} ${totalNet.toLocaleString()}`,
                    color: 'text-[var(--pro-azure-dark)] font-semibold' },
                ].map((s, i) => (
                  <div
                    key={s.label}
                    className="flex justify-between py-1 border-b border-slate-50 last:border-0"
                  >
                    <span className="text-slate-500">{s.label}</span>
                    <span className={`font-bold ${s.color}`}>
                      {payrollLoading ? '—' : s.value}
                    </span>
                  </div>
                ))}
                <button
                  onClick={() =>
                    printPayrollReport(
                      'Salary Summary Report',
                      [
                        [
                          'Total Gross',
                          `${currency} ${totalGross.toLocaleString()}`,
                        ],
                        [
                          'Total Pension (7%)',
                          `${currency} ${totalPension.toLocaleString()}`,
                        ],
                        [
                          'Employer Pension (11%)',
                          `${currency} ${totalEmployerPension.toLocaleString()}`,
                        ],
                        [
                          'Total Income Tax',
                          `${currency} ${totalTax.toLocaleString()}`,
                        ],
                        [
                          'Total Loan Deductions',
                          `${currency} ${totalLoans.toLocaleString()}`,
                        ],
                        [
                          'Total Net Pay',
                          `${currency} ${totalNet.toLocaleString()}`,
                        ],
                      ],
                      ['Description', 'Amount'],
                    )
                  }
                  className="mt-2 flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                >
                  <Printer size={12} /> Print Summary
                </button>
              </div>
            </div>

            {/* Subsidiary & Group Distribution - Strategic */}
            {settings?.org_structure_type &&
              settings.org_structure_type !== 'single' && (
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 overflow-hidden shadow-sm shadow-green-50">
                  <div className="px-5 py-4 border-b border-slate-100 bg-[var(--pro-azure-50)]/30 flex items-center gap-3">
                    <Layers size={16} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        Subsidiary & Group Distribution
                      </p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                        Consolidated Audit View
                      </p>
                    </div>
                  </div>
                  <div className="p-4 space-y-3 max-h-56 overflow-y-auto">
                    {Object.entries(bySubsidiary).map(
                      ([sub, s]: [string, any]) => (
                        <div
                          key={sub}
                          className="group p-3 rounded-xl border border-slate-50 hover:border-[var(--pro-azure-100)] dark:border-green-800 hover:bg-slate-50 transition-all"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <p className="text-xs font-semibold text-slate-800">
                              {sub}
                            </p>
                            <span className="text-[10px] font-bold text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] bg-[var(--pro-azure-50)]/50 dark:bg-green-950/10 px-2 py-0.5 rounded-full">
                              {s.count} Staff
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                              Net Liability
                            </p>
                            <p className="text-xs font-semibold text-[var(--pro-azure-dark)]">
                              {currency} {s.net.toLocaleString()}
                            </p>
                          </div>
                          <div className="mt-2 flex justify-end">
                            <button
                              onClick={() =>
                                printPayrollReport(
                                  `${sub} Subsidiary Payroll Audit`,
                                  payroll
                                    .filter(
                                      (p) =>
                                        (p.subsidiary ||
                                          'Direct Operations') === sub,
                                    )
                                    .map((p, i) => [
                                      p.employeeIdCode,
                                      `${p.firstName} ${p.lastName}`,
                                      p.departmentName,
                                      `${currency} ${(p.grossTotal ?? 0).toLocaleString()}`,
                                      `${currency} ${p.calculatedSalary.toLocaleString()}`,
                                    ]),
                                  ['ID', 'Name', 'Dept', 'Gross', 'Net Pay'],
                                )
                              }
                              className="text-[10px] font-medium text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] opacity-0 group-hover:opacity-100 transition-opacity uppercase tracking-wider"
                            >
                              Generate Audit PDF
                            </button>
                          </div>
                        </div>
                      ),
                    )}
                    {!Object.keys(bySubsidiary).length && (
                      <p className="text-xs text-slate-400 italic py-4 text-center">
                        No group data available
                      </p>
                    )}
                  </div>
                  <div className="px-4 pb-4">
                    <button
                      onClick={() =>
                        printPayrollReport(
                          'Consolidated Group Summary',
                          Object.entries(bySubsidiary).map(
                            ([sub, s]: [string, any]) => [
                              sub,
                              String(s.count),
                              `${currency} ${s.gross.toLocaleString()}`,
                              `${currency} ${s.pension.toLocaleString()}`,
                              `${currency} ${s.tax.toLocaleString()}`,
                              `${currency} ${s.net.toLocaleString()}`,
                            ],
                          ),
                          [
                            'Subsidiary / Group',
                            'Employees',
                            'Gross',
                            'Pension',
                            'Tax',
                            'Net Pay',
                          ],
                        )
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all w-full justify-center"
                    >
                      <Printer size={12} /> Print Consolidated Report
                    </button>
                  </div>
                </div>
              )}
          </div>

          {/* PFMS & Treasury Reports */}
          <div className="ovds-grid-layout cols-2">
            {/* PFMS Report */}
            <div className="ovds-widget-card overflow-hidden transition-colors">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-3">
                <Download size={16} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    PFMS Report
                  </p>
                  <p className="ovds-caption">
                    Public Financial Management System — Excel format
                  </p>
                </div>
                <span className="ml-auto text-[10px] font-medium text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] bg-[var(--pro-azure-50)] px-2 py-0.5 rounded-full border border-[var(--pro-azure-100)] uppercase">
                  After Approval
                </span>
              </div>
              <div className="p-4 space-y-3">
                <p className="ovds-caption">
                  Download PFMS-compatible salary data for{' '}
                  {getMonthName(filterMonth - 1)} {filterYear}. Available only
                  after salary approval.
                </p>
                <div className="space-y-1.5 text-xs border-t border-slate-100 pt-3">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Format</span>
                    <span className="font-bold">Excel (CSV)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Employees</span>
                    <span className="font-bold">{payroll.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Total Net Pay</span>
                    <span className="font-bold text-[var(--pro-azure-dark)]">
                      {currency} {totalNet.toLocaleString()}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    const header =
                      'Employee ID,Name,Department,Bank Account,Net Pay (ETB),Pension (ETB),Tax (ETB)\n';
const rows = payroll
                      .map(
                        (p) =>
                          `${p.employeeIdCode},"${p.firstName} ${p.lastName}","${p.departmentName}","—",${p.calculatedSalary},${(p.employeePension ?? 0).toFixed(2)},${(p.incomeTax ?? 0).toFixed(2)}`,
                      )
                      .join('\n');
                    downloadBlob(
                      new Blob([header + rows], { type: 'text/csv' }),
                      `PFMS_Report_${filterYear}_${String(filterMonth).padStart(2, '0')}.csv`,
                    );
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                >
                  <Download size={13} /> Download PFMS Report
                </button>
              </div>
            </div>

            {/* Treasury Report */}
            <div className="ovds-widget-card overflow-hidden transition-colors">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-3">
                <FileText size={16} className="text-slate-700" />
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Treasury Report
                  </p>
                  <p className="ovds-caption">
                    JSON format for financial system integration
                  </p>
                </div>
                <span className="ml-auto text-[10px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200 uppercase">
                  After Approval
                </span>
              </div>
              <div className="p-4 space-y-3">
                <p className="ovds-caption">
                  Download structured JSON salary data for Treasury/IBEX
                  integration for {getMonthName(filterMonth - 1)} {filterYear}.
                </p>
                <div className="space-y-1.5 text-xs border-t border-slate-100 pt-3">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Format</span>
                    <span className="font-bold">JSON (Text)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Records</span>
                    <span className="font-bold">{payroll.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Total Gross</span>
                    <span className="font-bold text-slate-700">
                      {currency} {totalGross.toLocaleString()}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    const payload = {
                      reportType: 'TREASURY_SALARY',
                      period: {
                        year: filterYear,
                        month: filterMonth,
                        monthName: getMonthName(filterMonth - 1) },
                      generatedAt: new Date().toISOString(),
                      organization: 'Ovds ovds',
                      summary: {
                        employees: payroll.length,
                        totalGross,
                        totalNet,
                        totalPension,
                        totalTax,
                        totalLoans },
                      employees: payroll.map((p, i) => ({
                        employeeId: p.employeeIdCode,
                        name: `${p.firstName} ${p.lastName}`,
                        department: p.departmentName,
                        grossPay: p.grossTotal ?? 0,
                        employeePension: p.employeePension ?? 0,
                        incomeTax: p.incomeTax ?? 0,
                        loanDeduction: p.loanDeduction ?? 0,
                        netPay: p.calculatedSalary })) };
const blob = new Blob([JSON.stringify(payload, null, 2)], {
                      type: 'application/json' });
                    downloadBlob(
                      blob,
                      `Treasury_Report_${filterYear}_${String(filterMonth).padStart(2, '0')}.json`,
                    );
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-[var(--pro-azure-50)]0 dark:bg-slate-800 text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] dark:hover:bg-slate-700 transition-all"
                >
                  <Download size={13} /> Download Treasury JSON
                </button>
              </div>
            </div>
          </div>

          {/* Full earning-deduction table */}
          <div className="ovds-widget-card overflow-hidden transition-colors">
            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <BarChart3 size={16} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Earning-Deduction Report — {getMonthName(filterMonth - 1)}{' '}
                    {filterYear}
                  </p>
                  <p className="ovds-caption">
                    {payroll.length} employees
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    printPayrollReport(
                      'Earning-Deduction Report',
                      payroll.map((p, i) => [
                        p.employeeIdCode,
                        `${p.firstName} ${p.lastName}`,
                        p.departmentName,
                        `${currency} ${(p.grossPay ?? 0).toLocaleString()}`,
                        `${currency} ${(p.otPay ?? 0).toLocaleString()}`,
                        `${currency} ${(p.grossTotal ?? 0).toLocaleString()}`,
                        `${currency} ${(p.employeePension ?? 0).toLocaleString()}`,
                        `${currency} ${(p.incomeTax ?? 0).toLocaleString()}`,
                        `${currency} ${(p.loanDeduction ?? 0).toLocaleString()}`,
                        `${currency} ${p.calculatedSalary.toLocaleString()}`,
                      ]),
                      [
                        'ID',
                        'Name',
                        'Dept',
                        'Basic',
                        'OT',
                        'Gross',
                        'Pension',
                        'Tax',
                        'Loan',
                        'Net',
                      ],
                    )
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure-50)]0 dark:bg-slate-800 text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] dark:hover:bg-slate-700 transition-all"
                >
                  <Printer size={12} /> Print
                </button>
                <button
                  onClick={() => downloadPayrollCSV('earning_deduction_report')}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                >
                  <Download size={12} /> CSV
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs ovds-table text-left">
                <thead>
                  <tr className="bg-white dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                    {[
                      'Employee',
                      'Dept',
                      'Basic Pay',
                      'OT Pay',
                      'Gross',
                      'Pension',
                      'Tax',
                      'Loan',
                      'Net Pay',
                    ].map((h, i) => (
                      <th
                        key={h}
                        className="px-4 py-3 ovds-label whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800/60">
                  {payrollLoading ? (
                    <Skeleton.TableRows cols={9} rows={3} />
                  ) : payroll.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="p-10 text-center text-slate-400 italic"
                      >
                        No data for selected period
                      </td>
                    </tr>
                  ) : (
                    payroll.map((p, i) => (
                      <tr key={p.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800">
                            {p.firstName} {p.lastName}
                          </p>
                          <p className="text-[10px] font-mono text-slate-400">
                            {p.employeeIdCode}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {p.departmentName}
                        </td>
                        <td className="px-4 py-3 text-[var(--pro-azure)] font-semibold">
                          {currency} {(p.grossPay ?? 0).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
                          {(p.otPay ?? 0) > 0
                            ? `${currency} ${(p.otPay ?? 0).toLocaleString()}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-800">
                          {currency} {(p.grossTotal ?? 0).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-violet-600">
                          {currency} {(p.employeePension ?? 0).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-rose-600">
                          {currency} {(p.incomeTax ?? 0).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-amber-600">
                          {(p.loanDeduction ?? 0) > 0
                            ? `${currency} ${(p.loanDeduction ?? 0).toLocaleString()}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[var(--pro-azure-dark)]">
                          {currency} {p.calculatedSalary.toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {payroll.length > 0 && (
                  <tfoot>
                    <tr className="bg-white border-t-2 border-slate-200">
                      <td
                        colSpan={2}
                        className="px-4 py-3 font-semibold text-slate-700 text-xs"
                      >
                        TOTALS ({payroll.length})
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--pro-azure-dark)] text-xs">
                        {currency}{' '}
                        {payroll
                          .reduce((s, p) => s + (p.grossPay ?? 0), 0)
                          .toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] text-xs">
                        {currency}{' '}
                        {payroll
                          .reduce((s, p) => s + (p.otPay ?? 0), 0)
                          .toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800 text-xs">
                        {currency} {totalGross.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-violet-700 text-xs">
                        {currency} {totalPension.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-rose-700 text-xs">
                        {currency} {totalTax.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-amber-700 text-xs">
                        {currency} {totalLoans.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--pro-azure-dark)] text-xs">
                        {currency} {totalNet.toLocaleString()}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Overtime & Increment Reports */}
          {payroll.length > 0 && (
            <div className="ovds-grid-layout cols-2">
              {/* Overtime Report */}
              <div className="ovds-widget-card overflow-hidden transition-colors">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-3">
                  <Activity size={16} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
                  <div>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      Overtime Report
                    </p>
                    <p className="ovds-caption">
                      OT hours and pay per employee
                    </p>
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  {(() => {
                    const otEmployees = payroll.filter(
                      (p: any) => (p.otHours ?? 0) > 0,
                    );
const totalOtHours = payroll.reduce(
                      (s: number, p: any) => s + (p.otHours ?? 0),
                      0,
                    );
const totalOtPay = payroll.reduce(
                      (s: number, p: any) => s + (p.otPay ?? 0),
                      0,
                    );
return (
                      <>
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div className="bg-[var(--pro-azure-50)] rounded-xl p-3 text-center">
                            <p className="font-semibold text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
                              {otEmployees.length}
                            </p>
                            <p className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] mt-0.5">With OT</p>
                          </div>
                          <div className="bg-white rounded-xl p-3 text-center">
                            <p className="font-semibold text-slate-700">
                              {totalOtHours.toFixed(1)}h
                            </p>
                            <p className="text-slate-400 mt-0.5">Total Hours</p>
                          </div>
                          <div className="bg-[var(--pro-azure-50)] rounded-xl p-3 text-center">
                            <p className="font-semibold text-[var(--pro-azure-dark)]">
                              {currency} {totalOtPay.toLocaleString()}
                            </p>
                            <p className="text-[var(--pro-azure)] mt-0.5">Total Pay</p>
                          </div>
                        </div>
                        <div className="max-h-40 overflow-y-auto space-y-1">
                          {otEmployees.slice(0, 10).map((p: any) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-0 text-xs"
                            >
                              <div>
                                <p className="font-medium text-slate-700">
                                  {p.firstName} {p.lastName}
                                </p>
                                <p className="text-slate-400">
                                  {p.departmentName}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
                                  {(p.otHours ?? 0).toFixed(1)}h
                                </p>
                                <p className="text-[var(--pro-azure)]">
                                  {currency} {(p.otPay ?? 0).toLocaleString()}
                                </p>
                              </div>
                            </div>
                          ))}
                          {otEmployees.length === 0 && (
                            <p className="text-xs text-slate-400 italic py-4 text-center">
                              No overtime recorded
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() =>
                              printPayrollReport(
                                'Overtime Report',
                                otEmployees.map((p: any) => [
                                  p.employeeIdCode,
                                  `${p.firstName} ${p.lastName}`,
                                  p.departmentName,
                                  `${(p.otHours ?? 0).toFixed(1)}h`,
                                  `${currency} ${(p.otPay ?? 0).toLocaleString()}`,
                                ]),
                                [
                                  'Emp ID',
                                  'Name',
                                  'Department',
                                  'OT Hours',
                                  'OT Pay',
                                ],
                              )
                            }
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)]"
                          >
                            <Printer size={12} /> Print
                          </button>
                          <button
                            onClick={() => {
                              const h =
                                'Employee ID,Name,Department,OT Hours,OT Pay (ETB)\n';
const rows = otEmployees
                                .map(
                                  (p: any) =>
                                    `${p.employeeIdCode},"${p.firstName} ${p.lastName}","${p.departmentName}",${(p.otHours ?? 0).toFixed(1)},${(p.otPay ?? 0).toFixed(2)}`,
                                )
                                .join('\n');
                              downloadBlob(
                                new Blob([h + rows], { type: 'text/csv' }),
                                `overtime_report_${filterYear}_${filterMonth}.csv`,
                              );
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
                          >
                            <Download size={12} /> CSV
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Increment History Report */}
              <div className="ovds-widget-card overflow-hidden transition-colors">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center gap-3">
                  <TrendingUp size={16} className="text-[var(--pro-azure)]" />
                  <div>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      Increment History Report
                    </p>
                    <p className="ovds-caption">
                      Salary increments due / applied this period
                    </p>
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  {(() => {
                    const dueIncrements = payroll.filter(
                      (p: any) =>
                        p.dateOfNextIncrement &&
                        new Date(p.dateOfNextIncrement) <=
                          new Date(filterYear, filterMonth, 0),
                    );
return (
                      <>
                        <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                          <div className="bg-[var(--pro-azure-50)] rounded-xl p-3 text-center">
                            <p className="font-semibold text-[var(--pro-azure-dark)]">
                              {dueIncrements.length}
                            </p>
                            <p className="text-[var(--pro-azure)] mt-0.5">
                              Due Increments
                            </p>
                          </div>
                          <div className="bg-white rounded-xl p-3 text-center">
                            <p className="font-semibold text-slate-700">
                              {payroll.length - dueIncrements.length}
                            </p>
                            <p className="text-slate-400 mt-0.5">Not Due</p>
                          </div>
                        </div>
                        <div className="max-h-40 overflow-y-auto space-y-1">
                          {dueIncrements.slice(0, 10).map((p: any) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-0 text-xs"
                            >
                              <div>
                                <p className="font-medium text-slate-700">
                                  {p.firstName} {p.lastName}
                                </p>
                                <p className="text-slate-400">
                                  {p.departmentName}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-slate-700">
                                  {currency}{' '}
                                  {(p.grossPay ?? 0).toLocaleString()}
                                </p>
                                <p className="text-[10px] text-[var(--pro-azure)]">
                                  {p.dateOfNextIncrement
                                    ? new Date(
                                        p.dateOfNextIncrement,
                                      ).toLocaleDateString()
                                    : '—'}
                                </p>
                              </div>
                            </div>
                          ))}
                          {dueIncrements.length === 0 && (
                            <p className="text-xs text-slate-400 italic py-4 text-center">
                              No increments due this period
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() =>
                              printPayrollReport(
                                'Increment History Report',
                                dueIncrements.map((p: any) => [
                                  p.employeeIdCode,
                                  `${p.firstName} ${p.lastName}`,
                                  p.departmentName,
                                  `${currency} ${(p.grossPay ?? 0).toLocaleString()}`,
                                  p.dateOfNextIncrement
                                    ? new Date(
                                        p.dateOfNextIncrement,
                                      ).toLocaleDateString()
                                    : '—',
                                  p.designation ?? '—',
                                ]),
                                [
                                  'Emp ID',
                                  'Name',
                                  'Department',
                                  'Current Salary',
                                  'Increment Date',
                                  'Designation',
                                ],
                              )
                            }
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)]"
                          >
                            <Printer size={12} /> Print
                          </button>
                          <button
                            onClick={() => {
                              const h =
                                'Employee ID,Name,Department,Current Salary,Increment Date,Designation\n';
const rows = dueIncrements
                                .map(
                                  (p: any) =>
                                    `${p.employeeIdCode},"${p.firstName} ${p.lastName}","${p.departmentName}",${(p.grossPay ?? 0).toFixed(2)},${p.dateOfNextIncrement ? new Date(p.dateOfNextIncrement).toLocaleDateString() : ''},${p.designation ?? ''}`,
                                )
                                .join('\n');
                              downloadBlob(
                                new Blob([h + rows], { type: 'text/csv' }),
                                `increment_history_${filterYear}_${filterMonth}.csv`,
                              );
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
                          >
                            <Download size={12} /> CSV
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* Monthly Salary Comparison */}
          {payroll.length > 0 && (
            <div className="ovds-widget-card overflow-hidden transition-colors">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <TrendingUp size={16} className="text-[var(--pro-azure)]" />
                  <div>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      Monthly Salary Comparison
                    </p>
                    <p className="ovds-caption">
                      Gross vs Net vs Deductions breakdown per employee
                    </p>
                  </div>
                </div>
                <button
                  onClick={() =>
                    printPayrollReport(
                      'Monthly Salary Comparison',
                      payroll.map((p: any) => [
                        p.employeeIdCode,
                        `${p.firstName} ${p.lastName}`,
                        p.departmentName,
                        `${currency} ${(p.grossTotal ?? 0).toLocaleString()}`,
                        `${currency} ${(p.totalDeductions ?? 0).toLocaleString()}`,
                        `${currency} ${(p.calculatedSalary ?? 0).toLocaleString()}`,
                        `${p.presentDays}/${p.workingDays}`,
                        `${(p.otHours ?? 0).toFixed(1)}h`,
                      ]),
                      [
                        'Emp ID',
                        'Name',
                        'Department',
                        'Gross',
                        'Total Ded.',
                        'Net Pay',
                        'Attendance',
                        'OT',
                      ],
                    )
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] transition-all"
                >
                  <Printer size={12} /> Print Comparison
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs ovds-table">
                  <thead className="bg-white text-[10px] text-slate-400 uppercase tracking-wide">
                    <tr>
                      <th className="px-4 py-3 text-left">Employee</th>
                      <th className="px-4 py-3 text-right">Gross</th>
                      <th className="px-4 py-3 text-right">Pension</th>
                      <th className="px-4 py-3 text-right">Tax</th>
                      <th className="px-4 py-3 text-right">Total Ded.</th>
                      <th className="px-4 py-3 text-right">Net Pay</th>
                      <th className="px-4 py-3 text-center">Ded. %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 dark:divide-slate-800/60">
                    {payroll.slice(0, 20).map((p: any) => {
                      const dedPct =
                        p.grossTotal > 0
                          ? (
                              ((p.totalDeductions ?? 0) / p.grossTotal) *
                              100
                            ).toFixed(1)
                          : '0.0';
return (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5">
                            <div className="font-medium text-slate-800">
                              {p.firstName} {p.lastName}
                            </div>
                            <div className="ovds-caption">
                              {p.departmentName}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium">
                            {(p.grossTotal ?? 0).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 text-right text-purple-600">
                            {(p.employeePension ?? 0).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 text-right text-rose-500">
                            {(p.incomeTax ?? 0).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 text-right text-rose-700 font-medium">
                            {(p.totalDeductions ?? 0).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold text-[var(--pro-azure-dark)]">
                            {(p.calculatedSalary ?? 0).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            <div className="flex items-center gap-1.5">
                              <div className="flex-1 bg-slate-100 rounded-full h-1.5">
                                <div
                                  className="bg-rose-400 h-1.5 rounded-full"
                                  style={{
                                    width: `${Math.min(100, parseFloat(dedPct))}%` }}
                                />
                              </div>
                              <span className="text-[10px] text-slate-500 w-8">
                                {dedPct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {payroll.length > 20 && (
                  <p className="px-4 py-2 text-xs text-slate-400 italic border-t">
                    Showing 20 of {payroll.length} — use Print/CSV for full
                    report
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Reimbursement Analytics — shown inside payroll tab */}
          {data?.reimbursement && (
            <div className="ovds-widget-card overflow-hidden">
              <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/30 flex items-center gap-3">
                <Receipt className="text-purple-500" size={20} />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
                    Field Reimbursement Analytics
                  </h3>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                    Tigray Per-Diem Claims Summary
                  </p>
                </div>
              </div>
              <div className="p-5 ovds-grid-layout cols-3">
                {/* By Status */}
                <div className="space-y-4">
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                    By Status
                  </p>
                  {(data.reimbursement.byStatus ?? []).map((s: any) => {
                    const colors: Record<string, string> = {
                      PENDING: 'bg-amber-400',
                      APPROVED: 'bg-[var(--pro-azure-50)]0',
                      REJECTED: 'bg-rose-400' };
                    const total =
                      (data.reimbursement.byStatus ?? []).reduce(
                        (a: number, b: any) => a + b.count,
                        0,
                      ) || 1;
                    return (
                      <div key={s.status} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                          <span className="capitalize">{s.status.toLowerCase()}</span>
                          <span>{s.count} · {currency} {s.total.toLocaleString()}</span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${(s.count / total) * 100}%` }}
                            className={`h-full ${colors[s.status] ?? 'bg-slate-400'} rounded-full`}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {!data.reimbursement.byStatus?.length && (
                    <p className="text-xs text-slate-400 italic">No claims yet</p>
                  )}
                </div>

                {/* By Tier */}
                <div className="space-y-4">
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                    By Location Tier
                  </p>
                  {(data.reimbursement.byTier ?? []).map((s: any) => {
                    const tierColors: Record<number, string> = {
                      1: 'bg-rose-400',
                      2: 'bg-amber-400',
                      3: 'bg-[var(--pro-azure-50)]0' };
                    const tierLabels: Record<number, string> = {
                      1: 'Tier 1 — Urban',
                      2: 'Tier 2 — Wereda',
                      3: 'Tier 3 — Rural' };
                    const total =
                      (data.reimbursement.byTier ?? []).reduce(
                        (a: number, b: any) => a + b.count,
                        0,
                      ) || 1;
                    return (
                      <div key={s.tier} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                          <span>{tierLabels[s.tier] ?? `Tier ${s.tier}`}</span>
                          <span>{s.count} · {currency} {s.total.toLocaleString()}</span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${(s.count / total) * 100}%` }}
                            className={`h-full ${tierColors[s.tier] ?? 'bg-slate-400'} rounded-full`}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {!data.reimbursement.byTier?.length && (
                    <p className="text-xs text-slate-400 italic">No claims yet</p>
                  )}
                </div>

                {/* By Purpose */}
                <div className="space-y-4">
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                    By Field Purpose
                  </p>
                  {(data.reimbursement.byPurpose ?? []).map((s: any) => {
                    const total =
                      (data.reimbursement.byPurpose ?? []).reduce(
                        (a: number, b: any) => a + b.count,
                        0,
                      ) || 1;
                    return (
                      <div key={s.purpose} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                          <span className="capitalize">{s.purpose}</span>
                          <span>{s.count} · {currency} {s.total.toLocaleString()}</span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${(s.count / total) * 100}%` }}
                            className="h-full bg-teal-500 rounded-full"
                          />
                        </div>
                      </div>
                    );
                  })}
                  {!data.reimbursement.byPurpose?.length && (
                    <p className="text-xs text-slate-400 italic">No claims yet</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* -- MONTHLY COMPARISON TAB -- */}
      {activeTab === 'comparison' &&
        (() => {
          // Build comparison map by employeeId
          const prevMap = new Map(prevPayroll.map((p, i) => [p.employeeId, p]));
const rows = payroll.map((cur, i) => {
            const prev = prevMap.get(cur.employeeId);
const netDiff =
              (cur.netPay ?? cur.calculatedSalary ?? 0) -
              (prev?.netPay ?? prev?.calculatedSalary ?? 0);
return { ...cur, prev, netDiff };
          });

          // Use hook stats instead of manual reduce
          const curTotalNet  = payrollStats.totalNet;
const prevTotalNet = prevPayrollStats.totalNet;
const totalDiff = curTotalNet - prevTotalNet;
return (
            <div className="space-y-5">
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Month-on-Month Payroll Comparison</p>
              {/* Filter bar */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 p-4 flex flex-wrap gap-4 items-end">
                <div>
                  <label className="block ovds-label mb-1">
                    Year
                  </label>
                  <select
                    value={filterYear}
                    onChange={(e) => setFilterYear(Number(e.target.value))}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-teal-400/20"
                  >
                    {Array.from(
                      { length: 5 },
                      (_, i) => new Date().getFullYear() - 2 + i,
                    ).map((y, i) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block ovds-label mb-1">
                    Current Month
                  </label>
                  <select
                    value={filterMonth}
                    onChange={(e) => setFilterMonth(Number(e.target.value))}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-teal-400/20"
                  >
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {getMonthName(i)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end gap-2 text-xs text-slate-400 font-medium pb-2">
                  Comparing{' '}
                  <span className="font-bold text-slate-700">
                    {getMonthName(prevMonth - 1)} {prevYear}
                  </span>{' '}
                  →{' '}
                  <span className="font-bold text-slate-700">
                    {getMonthName(filterMonth - 1)} {filterYear}
                  </span>
                </div>
              </div>

              {/* Summary diff cards */}
              <div className="ovds-grid-layout cols-3">
                {[
                  {
                    label: `${getMonthName(prevMonth - 1)} Net Pay`,
                    value: `${currency} ${prevTotalNet.toLocaleString()}`,
                    color: 'text-slate-700',
                    bg: 'bg-white' },
                  {
                    label: `${getMonthName(filterMonth - 1)} Net Pay`,
                    value: `${currency} ${curTotalNet.toLocaleString()}`,
                    color: 'text-[var(--pro-azure-dark)]',
                    bg: 'bg-[var(--pro-azure-50)]' },
                  {
                    label: 'Month-on-Month Change',
                    value: `${totalDiff >= 0 ? '+' : ''}${currency} ${totalDiff.toLocaleString()}`,
                    color:
                      totalDiff >= 0 ? 'text-[var(--pro-azure-dark)]' : 'text-rose-700',
                    bg: totalDiff >= 0 ? 'bg-[var(--pro-azure-50)]' : 'bg-rose-50' },
                ].map((s, i) => (
                  <div
                    key={s.label}
                    className={`${s.bg} rounded-2xl border border-slate-200 p-5`}
                  >
                    <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                      {s.label}
                    </p>
                    <p className={`text-xl font-semibold mt-1 ${s.color}`}>
                      {payrollLoading ? '—' : s.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Comparison table */}
              <div className="ovds-widget-card overflow-hidden transition-colors">
                <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Monthly Salary Comparison — Employee Wise
                  </p>
                  <button
                    onClick={() => {
                      const header = `Employee ID,Name,Department,${getMonthName(prevMonth - 1)} Net,${getMonthName(filterMonth - 1)} Net,Difference\n`;
const csvRows = rows
                        .map(
                          (r) =>
                            `${r.employeeIdCode},"${r.firstName} ${r.lastName}","${r.departmentName}",${(r.prev?.netPay ?? r.prev?.calculatedSalary ?? 0).toFixed(2)},${(r.netPay ?? r.calculatedSalary ?? 0).toFixed(2)},${r.netDiff.toFixed(2)}`,
                        )
                        .join('\n');
                      downloadBlob(
                        new Blob([header + csvRows], { type: 'text/csv' }),
                        `salary_comparison_${filterYear}_${filterMonth}.csv`,
                      );
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure-50)]0 dark:bg-slate-800 text-white rounded-xl text-xs font-bold hover:bg-[var(--pro-azure-dark)] dark:hover:bg-slate-700 transition-all"
                  >
                    <Download size={12} /> Export CSV
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm ovds-table">
                    <thead>
                      <tr className="bg-white border-b border-slate-200">
                        {[
                          'Employee',
                          'Department',
                          `${getMonthName(prevMonth - 1)} Net`,
                          `${getMonthName(filterMonth - 1)} Net`,
                          'Change',
                          'Trend',
                        ].map((h, i) => (
                          <th
                            key={h}
                            className="text-left px-4 py-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {payrollLoading ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-12 text-center text-slate-400 text-sm italic animate-pulse"
                          >
                            Loading comparison data...
                          </td>
                        </tr>
                      ) : rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-12 text-center text-slate-400 text-sm italic"
                          >
                            No payroll data for selected period
                          </td>
                        </tr>
                      ) : (
                        rows.map((r, i) => (
                          <tr
                            key={r.id || r.employeeIdCode}
                            className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50 transition-colors"
                          >
                            <td className="px-4 py-3">
                              <p className="text-xs font-bold text-slate-800">
                                {r.firstName} {r.lastName}
                              </p>
                              <p className="text-[10px] font-mono text-slate-400">
                                {r.employeeIdCode}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600">
                              {r.departmentName}
                            </td>
                            <td className="px-4 py-3 text-xs font-bold text-slate-600">
                              {r.prev ? (
                                `${currency} ${(r.prev.netPay ?? r.prev.calculatedSalary ?? 0).toLocaleString()}`
                              ) : (
                                <span className="text-slate-300 italic">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs font-bold text-slate-800">
                              {currency}{' '}
                              {(
                                r.netPay ??
                                r.calculatedSalary ??
                                0
                              ).toLocaleString()}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`text-xs font-bold ${r.netDiff > 0 ? 'text-[var(--pro-azure)]' : r.netDiff < 0 ? 'text-rose-600' : 'text-slate-400'}`}
                              >
                                {r.netDiff > 0 ? '+' : ''}
                                {r.netDiff.toFixed(0)}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${r.netDiff > 0 ? 'bg-[var(--pro-azure-light)]' : r.netDiff < 0 ? 'bg-rose-400' : 'bg-slate-300'}`}
                                  style={{
                                    width: `${Math.min(100, (Math.abs(r.netDiff) / Math.max(1, Math.abs(r.netPay ?? r.calculatedSalary ?? 1))) * 100 * 5)}%` }}
                                />
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()}

      {/* -- ATTENDANCE REPORTS TAB -- */}
      {activeTab === 'attendance' && (
        <>
          <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Attendance Overview</p>
          <div className="ovds-widget-card overflow-hidden">
            <div className="p-10 border-b border-slate-100 bg-slate-50/30 flex justify-between items-center">
              <div>
                <h3 className="text-2xl font-semibold text-slate-900 tracking-tight flex items-center gap-3">
                  <TrendingUp className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" size={28} />
                  {t('reports.weekly_trends')}
                </h3>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">
                  {t('reports.last_7_days')}
                </p>
              </div>
              <button
                onClick={handleExport}
                className="flex items-center gap-2 px-6 py-3 bg-white border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 transition-all text-xs font-semibold uppercase tracking-wider shadow-sm"
              >
                <Download size={16} />
                {t('reports.export_data')}
              </button>
            </div>
            <div className="p-10">
              <div className="flex items-end justify-between h-64 gap-4 px-4">
                {data?.attendanceStats?.map((stat: any, i: number) => {
                  const total = stat.present + stat.late + stat.absent || 1;
const presentHeight = (stat.present / total) * 100;
const lateHeight = (stat.late / total) * 100;
const absentHeight = (stat.absent / total) * 100;
return (
                    <div
                      key={i}
                      className="flex-1 flex flex-col items-center gap-4 group"
                    >
                      <div className="w-full flex flex-col justify-end gap-1 h-48 relative">
                        <div
                          style={{ height: `${presentHeight}%` }}
                          className="bg-[var(--pro-azure-50)]0 rounded-t-lg transition-all group-hover:brightness-110 shadow-lg shadow-green-100"
                          title={`Present: ${stat.present}`}
                        ></div>
                        <div
                          style={{ height: `${lateHeight}%` }}
                          className="bg-amber-400 transition-all group-hover:brightness-110 shadow-lg shadow-amber-400/10"
                          title={`Late: ${stat.late}`}
                        ></div>
                        <div
                          style={{ height: `${absentHeight}%` }}
                          className="bg-rose-400 rounded-b-lg transition-all group-hover:brightness-110 shadow-lg shadow-rose-400/10"
                          title={`Absent: ${stat.absent}`}
                        ></div>
                      </div>
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                        {stat.date}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-12 flex justify-center gap-5 border-t border-slate-100 pt-8">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-[var(--pro-azure-50)]0 rounded-full"></div>
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    {t('reports.on_time')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-amber-400 rounded-full"></div>
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    {t('reports.late_arrival')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-rose-400 rounded-full"></div>
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    {t('reports.absent')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="ovds-grid-layout cols-2 gap-lg">
            {/* Leave Distribution */}
            <div className="ovds-widget-card overflow-hidden">
              <div className="p-5 border-b border-slate-100 bg-slate-50/30">
                <h3 className="text-xl font-semibold text-slate-900 tracking-tight flex items-center gap-3">
                  <PieChart className="text-[var(--pro-azure)]" size={24} />
                  {t('reports.leave_dist')}
                </h3>
              </div>
              <div className="p-5 space-y-5">
                {data?.leaveStats?.length === 0 || !data?.leaveStats ? (
                  <div className="py-12 text-center text-slate-400 italic">
                    {t('reports.no_leaves')}
                  </div>
                ) : (
                  data?.leaveStats?.map((stat: any, i: number) => (
                    <div key={i} className="space-y-2">
                      <div className="flex justify-between items-center px-1">
                        <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                          {t(`leaves.types.${stat.type.toLowerCase()}`) ||
                            stat.type}
                        </span>
                        <span className="text-xs font-semibold text-slate-900">
                          {stat.count} {t('reports.requests')}
                        </span>
                      </div>
                      <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/50">
                        <div
                          style={{
                            width: `${(stat.count / (data?.leaveStats?.reduce((a: any, b: any) => a + b.count, 0) || 1)) * 100}%` }}
                          className={`h-full bg-[var(--pro-azure-50)]0 rounded-full shadow-sm`}
                        ></div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Department Distribution */}
            <div className="ovds-widget-card overflow-hidden">
              <div className="p-5 border-b border-slate-100 bg-slate-50/30">
                <h3 className="text-xl font-semibold text-slate-900 tracking-tight flex items-center gap-3">
                  <Briefcase className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" size={24} />
                  {t('reports.dept_dist')}
                </h3>
              </div>
              <div className="p-5 space-y-5">
                {data?.departmentStats?.map((stat: any, i: number) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-100 hover:border-[var(--pro-azure-100)] dark:border-green-800 transition-all group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-[var(--pro-azure)] dark:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] font-semibold border border-slate-200 shadow-sm group-hover:scale-110 transition-transform">
                        {stat.name[0]}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-800 tracking-tight">
                          {stat.name}
                        </p>
                        <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                          {t('reports.active_division')}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-semibold text-slate-900 leading-none">
                        {stat.employees}
                      </p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter mt-1">
                        {t('reports.staff_count')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Audit & Health Summary */}
          <div className="ovds-grid-layout cols-3">
            <div className="lg:col-span-1 bg-white dark:bg-gradient-to-br dark:from-slate-900 dark:to-slate-800 rounded-2xl p-10 text-white shadow-2xl shadow-slate-900/20 relative overflow-hidden">
              <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-[var(--pro-azure-50)] dark:bg-white/5 rounded-full blur-3xl"></div>
              <div className="relative z-10 space-y-8">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-[var(--pro-azure-100)] dark:bg-white/10 rounded-2xl backdrop-blur-md border border-[var(--pro-azure-100)] dark:border-white/10">
                    <Shield size={24} className="text-[var(--pro-azure-light)]" />
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold tracking-tight">
                      {t('reports.system_integrity')}
                    </h4>
                    <p className="text-[10px] font-bold text-slate-500 dark:text-white/40 uppercase tracking-wider mt-1">
                      {t('reports.audit_status_secure')}
                    </p>
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="flex justify-between items-end border-b border-white/5 pb-4">
                    <span className="text-xs font-bold text-slate-500 dark:text-white/60 uppercase tracking-wider">
                      {t('reports.db_health')}
                    </span>
                    <span className="text-sm font-semibold text-[var(--pro-azure-light)]">
                      {systemHealth?.uptime ?? '—'}
                    </span>
                  </div>
                  <div className="flex justify-between items-end border-b border-white/5 pb-4">
                    <span className="text-xs font-bold text-slate-500 dark:text-white/60 uppercase tracking-wider">
                      {t('reports.pending_verifications')}
                    </span>
                    <span className="text-sm font-semibold text-amber-400">
                      {systemHealth?.pendingVerifications ??
                        systemHealth?.recentVerifications ??
                        '—'}{' '}
                      {t('reports.records')}
                    </span>
                  </div>
                  <div className="flex justify-between items-end border-b border-white/5 pb-4">
                    <span className="text-xs font-bold text-slate-500 dark:text-white/60 uppercase tracking-wider">
                      {t('reports.total_records')}
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {systemHealth?.dbRecords ?? '—'}
                    </span>
                  </div>
                </div>

                <Link to="/settings/audit-logs" className="block w-full">
                  <button className="w-full py-4 bg-[var(--pro-azure-50)] dark:bg-white/5 hover:bg-[var(--pro-azure-100)] dark:bg-white/10 border border-[var(--pro-azure-100)] dark:border-white/10 rounded-xl text-[10px] font-semibold uppercase tracking-[0.2em] transition-all">
                    {t('reports.view_audit_logs')}
                  </button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-2 ovds-widget-card overflow-hidden">
              <div className="p-5 border-b border-slate-100 bg-slate-50/30 flex justify-between items-center">
                <h3 className="text-xl font-semibold text-slate-900 tracking-tight flex items-center gap-3">
                  <Activity className="text-rose-500" size={24} />
                  {t('reports.recent_status')}
                </h3>
                <span className="px-3 py-1 bg-rose-50 text-rose-600 rounded-lg text-[10px] font-extrabold border border-rose-100">
                  {t('reports.real_time')}
                </span>
              </div>
              <div className="p-5">
                <div className="space-y-4">
                  {[
                    {
                      label: t('reports.standard_arrival'),
                      val: rates.present,
                      color: 'bg-[var(--pro-azure-50)]0' },
                    {
                      label: t('reports.late_arrival_rate'),
                      val: rates.late,
                      color: 'bg-amber-500' },
                    {
                      label: t('reports.absence_rate'),
                      val: rates.absent,
                      color: 'bg-rose-500' },
                  ].map((m, i) => (
                    <div key={i} className="space-y-2">
                      <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        <span>{m.label}</span>
                        <span className="text-slate-900">{m.val}%</span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${m.val}%` }}
                          className={`h-full ${m.color} rounded-full`}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-8 pt-8 border-t border-slate-50 text-center">
                  <p className="text-xs text-slate-400 font-medium italic">
                    {t('reports.generating_data_notice')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* -- FINANCIAL REPORTS TAB (duplicate) removed -- */}

      {/* Scheduled Export Modal */}
      {showScheduledExport && (
        <ScheduledExportModal onClose={() => setShowScheduledExport(false)} />
      )}

      {/* -- SALES TAX SUMMARY TAB -- */}
      {activeTab === 'sales-tax' && (
        <SalesTaxSummaryTab currency={settings?.ovds_base_currency || 'ETB'} />
      )}

      {/* -- TAX LIABILITY DASHBOARD TAB -- */}
      {activeTab === 'tax-liability' && (
        <TaxLiabilityTab currency={settings?.ovds_base_currency || 'ETB'} companyId={selectedCompanyId ?? undefined} />
      )}

      {/* -- IAS 1 STATEMENT OF CHANGES IN EQUITY TAB -- */}
      {activeTab === 'equity-changes' && (
        <EquityChangesTab currency={settings?.ovds_base_currency || 'ETB'} companyId={selectedCompanyId ?? undefined} />
      )}

      {/* -- IFRS 9 ECL TAB -- */}
      {activeTab === 'ifrs9-ecl' && (
        <Ifrs9EclTab currency={settings?.ovds_base_currency || 'ETB'} companyId={selectedCompanyId ?? undefined} />
      )}

      {/* -- NOTES TO FINANCIAL STATEMENTS TAB (IAS 1.112) -- */}
      {activeTab === 'notes' && (
        <NotesToFinancialsTab
          currency={settings?.ovds_base_currency || 'ETB'}
          companyId={selectedCompanyId ?? undefined}
        />
      )}

      {/* -- CUSTOM REPORT BUILDER TAB -- */}
      {activeTab === 'builder' && (
        <CustomReportBuilder currency={settings?.ovds_base_currency || 'ETB'} />
      )}

      {/* -- CUSTOMER STATEMENT TAB -- */}
      {activeTab === 'customers' && (
        <CustomerStatementTab currency={settings?.ovds_base_currency || 'ETB'} companyId={selectedCompanyId ?? undefined} />
      )}

      {/* -- CUSTOMER GROWTH TAB -- */}
      {activeTab === 'customer-growth' && (
        <CustomerGrowthTab currency={settings?.ovds_base_currency || 'ETB'} companyId={selectedCompanyId ?? undefined} />
      )}

      {/* -- IAS 12 DEFERRED TAX TAB -- */}
      {activeTab === 'deferred-tax' && (
        <DeferredTaxTab currency={settings?.ovds_base_currency || 'ETB'} companyId={selectedCompanyId ?? undefined} />
      )}

      {/* -- IFRS 15 REVENUE RECOGNITION TAB -- */}
      {activeTab === 'ifrs15' && (
        <Ifrs15Tab currency={settings?.ovds_base_currency || 'ETB'} companyId={selectedCompanyId ?? undefined} />
      )}

      {/* -- AR/AP AGING + DUNNING TAB -- */}
      {activeTab === 'ar-aging' && (
        <ArAgingTab currency={settings?.ovds_base_currency || 'ETB'} companyId={selectedCompanyId ?? undefined} />
      )}

      {/* -- APPROVAL WORKFLOW TAB -- */}
      {activeTab === 'approvals' && (
        <ApprovalsTab currency={settings?.ovds_base_currency || 'ETB'} companyId={selectedCompanyId ?? undefined} />
      )}

      {/* -- IFRS 10 GROUP CONSOLIDATION TAB -- */}
      {activeTab === 'consolidation' && (
        <ConsolidationTab currency={settings?.ovds_base_currency || 'ETB'} companyId={selectedCompanyId ?? undefined} />
      )}

      {/* -- SAF-T EXPORT TAB -- */}
      {activeTab === 'saft' && (
        <SaftExportTab companyId={selectedCompanyId ?? undefined} />
      )}
    </div>
  </AppPage>
);
};
export default Reports;


















