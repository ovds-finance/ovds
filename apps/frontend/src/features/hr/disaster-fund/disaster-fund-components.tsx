/* eslint-disable */
import React, {
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo } from 'react';
import { AppPage } from '@ovds/ui';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, NavLink } from 'react-router-dom';
import { BEARER_PREFIX } from '../../../utils/constants';
import {
  ShieldAlert,
  Plus,
  RefreshCw,
  TrendingUp,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Trash2,
  Download,
  BarChart3,
  ListChecks,
  LayoutDashboard,
  Zap,
  Edit2,
  X,
  Search,
  History,
  CalendarClock,
  ChevronRight,
  Info,
  FileText,
  Calculator,
  Printer,
  ChevronUp,
  ChevronDown as ChevronDownIcon,
  ExternalLink,
  ArrowUpRight,
  ArrowDownRight,
  Banknote,
  Eye,
  Building2,
  Send,
  Globe,
  BadgeCheck,
  Copy,
  Layers,
  RotateCcw,
  BookOpen,
  Landmark,
  Wallet,
  Users2,
  Mail,
  Phone,
  MapPin,
  Scale,
  ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../services/api';
import { useAuth } from '../../../rbac/AuthContext';
import { useInterval } from '../../../hooks';
import { usePageTitle } from '../../../hooks/usePageTitle';
import { confirm, prompt } from '../../../utils/confirm';
import { useDebounce } from '../../../hooks';
import { useLocalStorage } from '../../../hooks';
import {
  LedgerModal,
  AccountModal,
  JournalModal,
  BankModal,
  PeriodManager,
  ReportsPanel,
  BankTransactionModal,
  VendorModal,
  VendorBillSummary,
  BankAccountCard } from '../../../components/accounting';
import LevyCollectionPanel from '../../../components/disaster-fund/LevyCollectionPanel';
import IASBUpdateBanner from '../../../components/iasbUpdateBanner';
import { useAuditLog } from '../../../hooks/useAuditLog';
import { useBusiness } from '../../../context/businessContext';
import { useMutation } from '../../../hooks/useMutation';
import { useFormValidation } from '../../../hooks';
import { useErrorHandler } from '../../../hooks/useErrorHandler';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, LineChart, Line,
  PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip as RechartTooltip,
  Legend, RadialBarChart, RadialBar, ComposedChart,
} from 'recharts';

// -- Types ---------------------------------------------------------------------
type FundStatus = 'PENDING' | 'REMITTED' | 'OVERDUE';
type SortDir = 'asc' | 'desc';
type FundCategory =
  | 'LOAN_VALUE'
  | 'INSURANCE_PREMIUM'
  | 'SERVICE_FEES'
  | 'AIRTIME_SALES'
  | 'TICKET_SALES'
  | 'ANNUAL_SALES_REVENUE'
  | 'FUEL_SALES'
  | 'TOBACCO_ALCOHOL'
  | 'GOVERNMENT_SERVICES'
  | 'GOVERNMENT_BUDGET'
  | 'SALARY_CONTRIBUTION'
  | 'DIVIDEND'
  | 'CONTRABAND_PROCEEDS'
  | 'TELECOM_DIGITAL'
  | 'OTHER';
interface Contribution {
  id: string;
  category: FundCategory;
  description?: string;
  baseAmount: number;
  levyAmount: number;
  period: string;
  status: FundStatus;
  remittedAt?: string;
  dueDate?: string;
  notes?: string;
  createdAt: string;
}
interface Summary {
  totalLevy: number;
  totalRemitted: number;
  totalPending: number;
  totalOverdue: number;
  byCategory: Record<string, number>;
  count: { total: number; remitted: number; pending: number; overdue: number };
}
interface TrendPoint {
  period: string;
  total: number;
  remitted: number;
  pending: number;
  overdue: number;
}
interface LevyRule {
  category: string;
  description: string;
  exampleBase: number;
  exampleLevy: number;
  isQuarterly: boolean;
}
interface AuditEntry {
  id: string;
  contributionId: string;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  performedBy?: string;
  detail?: string;
  createdAt: string;
}
interface ScheduleEntry {
  id: string;
  year: number;
  quarter: number;
  category: string;
  dueDate: string;
  estimatedLevy: number;
  status: string;
  notes?: string;
}
interface QuarterSummary {
  quarter: number;
  period: string;
  total: number;
  remitted: number;
  pending: number;
  overdue: number;
  count: number;
}
interface CalcRow {
  id: string;
  category: FundCategory;
  label: string;
  baseAmount: string;
  levyAmount: number | null;
}
interface FundNote {
  id: string;
  contributionId: string;
  content: string;
  authorName?: string;
  createdAt: string;
}
interface TargetRow {
  category: string;
  targetAmount: number;
  actualTotal: number;
  remitted: number;
  variance: number;
  pctOfTarget: number | null;
  targetId: string | null;
  notes: string | null;
}
interface ComplianceScore {
  score: number;
  grade: string;
  breakdown: {
    total: number;
    remitted: number;
    overdue: number;
    onTime: number;
    remittanceRate: number;
    overdueRate: number;
    onTimeRate: number;
  };
}
interface UpcomingDue {
  id: string;
  category: FundCategory;
  description?: string;
  levyAmount: number;
  period: string;
  dueDate: string;
}
interface RemittanceRecord {
  id: string;
  contributionId: string;
  amount: number;
  bankName?: string;
  referenceNo?: string;
  remittedAt: string;
  remittedBy?: string;
  notes?: string;
}
interface YearComparison {
  year: number;
  total: number;
  remitted: number;
  pending: number;
  overdue: number;
  count: number;
}
interface SavedReport {
  id: string;
  title: string;
  period?: string;
  year?: number;
  status?: string;
  totalLevy: number;
  totalRemitted: number;
  totalPending: number;
  totalOverdue: number;
  recordCount: number;
  generatedBy?: string;
  createdAt: string;
}
interface DrillDown {
  category: string;
  totalLevy: number;
  totalRemitted: number;
  count: number;
  byPeriod: {
    period: string;
    total: number;
    remitted: number;
    count: number;
  }[];
  recent: Contribution[];
}

// ERCA types
type ErcaStatus = 'PENDING' | 'SUBMITTED' | 'ACKNOWLEDGED' | 'FAILED';
interface ErcaSubmission {
  id: string;
  period: string;
  dueDate: string;
  totalLevy: number;
  totalRemitted: number;
  totalPending: number;
  categoryBreakdown: Record<
    string,
    { levy: number; base: number; count: number }
  >;
  contributionIds: string[];
  status: ErcaStatus;
  submittedAt?: string;
  submittedBy?: string;
  ercaReferenceNo?: string;
  paymentMethod?: string;
  bankName?: string;
  paymentReference?: string;
  notes?: string;
  acknowledgedAt?: string;
  createdAt: string;
}
interface ErcaPayload {
  period: string;
  dueDate: string;
  totalLevy: number;
  totalRemitted: number;
  totalPending: number;
  categoryBreakdown: Record<
    string,
    { levy: number; base: number; count: number }
  >;
  contributionIds: string[];
  contributionCount: number;
}
interface ErcaDashboardStats {
  recentSubmissions: ErcaSubmission[];
  overdue: ErcaSubmission[];
  counts: {
    pending: number;
    submitted: number;
    acknowledged: number;
    overdue: number;
  };
  totalLevyPending: number;
  totalLevySubmitted: number;
}
interface ForecastResult {
  nextPeriod: string;
  nextDueDate: string;
  daysUntilDue: number;
  totalForecast: number;
  forecasts: { category: string; forecastLevy: number }[];
  basedOnPeriods: string[];
}
interface NextDue {
  period: string;
  dueDate: string;
  daysLeft: number;
  isUrgent: boolean;
  isOverdue: boolean;
}
interface MonthlyHeatmapPoint {
  month: number;
  label: string;
  total: number;
  remitted: number;
  pending: number;
  overdue: number;
  count: number;
  topCategory: string | null;
}
interface ErcaComplianceYear {
  year: number;
  total: number;
  submitted: number;
  acknowledged: number;
  onTime: number;
  complianceRate: number;
  onTimeRate: number;
  totalLevy: number;
}
export const BUSINESS_TYPES = [
  { key: 'MANUFACTURING', label: 'Manufacturing', icon: '🏭' },
  { key: 'LARGE_ENTERPRISE', label: 'Large Enterprise', icon: '🏢' },
  { key: 'MEDIUM_ENTERPRISE', label: 'Medium Enterprise', icon: '🏬' },
  { key: 'SMALL_BUSINESS', label: 'Small Business', icon: '🏪' },
  { key: 'FREELANCER', label: 'Freelancer', icon: '💼' },
  { key: 'GOVERNMENT', label: 'Government', icon: '🏛️' },
];

// -- Constants -----------------------------------------------------------------
export const CATEGORY_LABELS: Record<FundCategory, string> = {
  LOAN_VALUE: 'Loan Value',
  INSURANCE_PREMIUM: 'Insurance Premium',
  SERVICE_FEES: 'Service Fees (Bank/Mobile)',
  AIRTIME_SALES: 'Airtime Sales',
  TICKET_SALES: 'Domestic Flight Ticket',
  ANNUAL_SALES_REVENUE: 'Annual Sales Revenue',
  FUEL_SALES: 'Fuel Sales',
  TOBACCO_ALCOHOL: 'Tobacco & Alcohol',
  GOVERNMENT_SERVICES: 'Government Service Fee',
  GOVERNMENT_BUDGET: 'Government Budget',
  SALARY_CONTRIBUTION: 'Salary Contribution',
  DIVIDEND: 'Dividend Income',
  CONTRABAND_PROCEEDS: 'Contraband Proceeds',
  TELECOM_DIGITAL: 'Telecom / Digital Services',
  OTHER: 'Other' };
// Regulation No. 570/2025 — updated rates
export const CATEGORY_DESCS: Record<FundCategory, string> = {
  LOAN_VALUE: '1% of disbursed loan amount',
  INSURANCE_PREMIUM: '1% of insurance premium',
  SERVICE_FEES: '5% of bank & mobile service fees',
  AIRTIME_SALES: '5% of telecom airtime revenue',
  TICKET_SALES: 'ETB 100 flat per domestic flight ticket',
  ANNUAL_SALES_REVENUE: '5% of paid invoice subtotals',
  FUEL_SALES: 'ETB 200 flat per fuel issuance',
  TOBACCO_ALCOHOL: '5% of sales value',
  GOVERNMENT_SERVICES: 'ETB 200 flat per government service rendered',
  GOVERNMENT_BUDGET: '0.25% of annual government budget',
  SALARY_CONTRIBUTION: '1% of net salary per payroll period',
  DIVIDEND: '1% of dividend distributions',
  CONTRABAND_PROCEEDS: '1% of confiscated goods value',
  TELECOM_DIGITAL: '5% of telecom/digital service revenue — Reg. 570/2025',
  OTHER: '1% — default fallback for uncategorized' };
export const FLAT_CATS = ['TICKET_SALES', 'FUEL_SALES', 'GOVERNMENT_SERVICES'];
export const STATUS_CLS: Record<FundStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  REMITTED: 'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)]',
  OVERDUE: 'bg-rose-50 text-rose-700 border-rose-200' };
export const SCHED_CLS: Record<string, string> = {
  UPCOMING: 'bg-slate-500/15 text-slate-500 border-slate-200',
  DUE: 'bg-amber-50 text-amber-700 border-amber-200',
  PAID: 'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)]',
  MISSED: 'bg-rose-50 text-rose-700 border-rose-200' };
export const ERCA_STATUS_CLS: Record<ErcaStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  SUBMITTED: 'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)]',
  ACKNOWLEDGED: 'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)]',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200' };
export const CAT_COLORS = [
  '#f97316',
  '#00E784',
  '#00E784',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f59e0b',
  '#4FBA6F',
  '#ef4444',
  '#84cc16',
  '#06b6d4',
  '#a855f7',
  '#64748b',
];
export const fmt = (n: number) =>
  new Intl.NumberFormat('en-ET', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2 }).format(n);
export const currentYear = () => new Date().getFullYear();
export const currentPeriod = () => {
  const d = new Date();
return `${d.getFullYear()}-Q${Math.ceil((d.getMonth() + 1) / 3)}`;}
export const BLANK_FORM = {
  category: 'LOAN_VALUE' as FundCategory,
  description: '',
  baseAmount: '',
  period: currentPeriod(),
  dueDate: '',
  notes: '' };
export const newCalcRow = (): CalcRow => ({
  id: Math.random().toString(36).slice(2),
  category: 'LOAN_VALUE',
  label: '',
  baseAmount: '',
  levyAmount: null });

// -- Keyboard shortcuts modal --------------------------------------------------
export const ShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div
    className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    onClick={onClose}
  >
    <div
      className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-sm shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <h3 className="text-sm font-semibold text-slate-900">Keyboard Shortcuts</h3>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-slate-900 transition-colors"
        >
          <X size={16} />
        </button>
      </div>
      <div className="p-4 space-y-1.5">
        {[
          ['N', 'New contribution'],
          ['?', 'Toggle shortcuts panel'],
          ['Esc', 'Close modal / collapse row'],
          ['Enter', 'Confirm inline edit'],
          ['↑ / ↓', 'Sort column (click header)'],
        ].map(([key, desc]) => (
          <div
            key={key}
            className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
          >
            <span className="ovds-caption">{desc}</span>
            <kbd className="px-2 py-0.5 bg-slate-200 border border-slate-300 rounded text-[10px] text-slate-600 font-mono">
              {key}
            </kbd>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// -- Skeleton loader -----------------------------------------------------------
export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse bg-slate-200 rounded-lg ${className}`} />
);
export const StatsSkeleton = () => (
  <div className="ovds-grid-layout cols-4">
    {[...Array(4)].map((_, i) => (
      <div
        key={i}
        className="bg-white border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm p-4 space-y-3"
      >
        <Skeleton className="w-8 h-8 rounded-lg" />
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-6 w-32" />
      </div>
    ))}
  </div>
);

// -- Sort icon -----------------------------------------------------------------
export const SortIcon: React.FC<{
  col: string;
  sortCol: string;
  sortDir: SortDir;
}> = ({ col, sortCol, sortDir }) => {
  if (col !== sortCol)
    return <ChevronDownIcon size={10} className="text-slate-400 ml-0.5" />;
return sortDir === 'asc' ? (
    <ChevronUp size={10} className="text-[var(--pro-azure)] ml-0.5" />
  ) : (
    <ChevronDownIcon size={10} className="text-[var(--pro-azure)] ml-0.5" />
  );}

// -- Mini bar chart ------------------------------------------------------------
export const MiniBarChart: React.FC<{ data: TrendPoint[] }> = ({ data }) => {
  if (!data.length)
    return (
      <p className="text-slate-400 text-xs text-center py-6">
        No trend data yet.
      </p>
    );
const max = Math.max(...data.map((d, i) => d.total), 1);
return (
    <div className="flex items-end gap-1.5 h-28 w-full">
      {data.slice(-12).map((d, i) => (
        <div
          key={d.period}
          className="flex-1 flex flex-col items-center gap-0.5 group relative"
        >
          <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-white border border-slate-200 text-slate-900 shadow-lg text-[10px] px-2.5 py-1.5 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-10 shadow-xl">
            <p className="font-bold mb-0.5">{d.period}</p>
            <p>Total: ETB {fmt(d.total)}</p>
            <p className="text-[var(--pro-azure)]">Remitted: ETB {fmt(d.remitted)}</p>
            <p className="text-amber-600">Pending: ETB {fmt(d.pending)}</p>
            {d.overdue > 0 && (
              <p className="text-rose-600">Overdue: ETB {fmt(d.overdue)}</p>
            )}
          </div>
          <div
            className="w-full rounded-t-sm bg-slate-100 relative overflow-hidden rounded-t-sm"
            style={{ height: `${(d.total / max) * 100}%`, minHeight: 4 }}
          >
            <div
              className="absolute bottom-0 left-0 right-0 bg-[var(--pro-azure-50)]0 rounded-t-sm"
              style={{
                height: `${(d.remitted / Math.max(d.total, 1)) * 100}%` }}
            />
          </div>
          <span className="text-[8px] text-slate-400 truncate w-full text-center">
            {d.period.replace(/\d{4}-/, '')}
          </span>
        </div>
      ))}
    </div>
  );}

// -- Donut chart ---------------------------------------------------------------
export const DonutChart: React.FC<{ data: Record<string, number> }> = ({ data }) => {
  const entries = Object.entries(data)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
const total = entries.reduce((s, [, v]) => s + v, 0);
if (!total)
    return (
      <p className="text-slate-400 text-xs text-center py-6">No data yet.</p>
    );
let cumAngle = -90;
const r = 60;
const cx = 80;
const cy = 80;
const slices = entries.map(([cat, val], i) => {
    const angle = (val / total) * 360;
const start = cumAngle;
    cumAngle += angle;
const toRad = (a: number) => (a * Math.PI) / 180;
const x1 = cx + r * Math.cos(toRad(start));
const y1 = cy + r * Math.sin(toRad(start));
const x2 = cx + r * Math.cos(toRad(start + angle));
const y2 = cy + r * Math.sin(toRad(start + angle));
return {
      cat,
      val,
      color: CAT_COLORS[i % CAT_COLORS.length],
      path: `M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${angle > 180 ? 1 : 0},1 ${x2},${y2} Z` };
  });
return (
    <div className="flex items-center gap-4 flex-wrap">
      <svg width="160" height="160" className="shrink-0">
        {slices.map((s, i) => (
          <path key={s.cat} d={s.path} fill={s.color} opacity={0.85} />
        ))}
        <circle cx={cx} cy={cy} r={38} fill="#0f172a" />
        <text
          x={cx}
          y={cy - 6}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="9"
          fontWeight="bold"
        >
          TOTAL
        </text>
        <text
          x={cx}
          y={cy + 8}
          textAnchor="middle"
          fill="white"
          fontSize="8"
          fontWeight="bold"
        >
          ETB {fmt(total)}
        </text>
      </svg>
      <div className="flex flex-col gap-1 flex-1 min-w-0">
        {slices.slice(0, 8).map((s, i) => (
          <div key={s.cat} className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ background: s.color }}
            />
            <span className="text-[11px] text-slate-500 truncate flex-1">
              {CATEGORY_LABELS[s.cat as FundCategory] ?? s.cat}
            </span>
            <span className="text-[11px] text-slate-900 font-mono shrink-0">
              {((s.val / total) * 100).toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );}

// -- Audit drawer --------------------------------------------------------------
export const AuditDrawer: React.FC<{
  logs: AuditEntry[];
  onClose: () => void;
  title: string;
}> = ({ logs, onClose, title }) => {
  const [auditFilter, setAuditFilter] = useState('');
const filtered = auditFilter
    ? logs.filter(
        (l) =>
          l.action.toLowerCase().includes(auditFilter.toLowerCase()) ||
          (l.performedBy ?? '')
            .toLowerCase()
            .includes(auditFilter.toLowerCase()) ||
          (l.detail ?? '').toLowerCase().includes(auditFilter.toLowerCase()),
      )
    : logs;
return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md bg-white border-l border-slate-200 h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <History size={16} className="text-[var(--pro-azure)]" />
            <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
            <span className="text-[10px] text-slate-400 bg-slate-200 px-1.5 py-0.5 rounded">
              {logs.length}
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        {logs.length > 4 && (
          <div className="px-4 py-2.5 border-b border-slate-100">
            <div className="relative">
              <Search
                size={11}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                placeholder="Filter by action, user, detail..."
                className="w-full bg-white border border-slate-200 rounded-lg pl-7 pr-3 py-1.5 text-xs text-slate-600 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filtered.length === 0 ? (
            <p className="text-slate-400 text-xs text-center py-8">
              {auditFilter ? 'No matching entries.' : 'No audit entries.'}
            </p>
          ) : (
            filtered.map((l, i) => (
              <div key={l.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-2 h-2 rounded-full mt-1 shrink-0 ${l.action === 'CREATED' ? 'bg-[var(--pro-azure-light)]' : l.action === 'DELETED' ? 'bg-rose-400' : l.action === 'STATUS_CHANGED' ? 'bg-orange-400' : 'bg-slate-500'}`}
                  />
                  {i < filtered.length - 1 && (
                    <div className="w-px flex-1 bg-slate-200/60 mt-1" />
                  )}
                </div>
                <div className="pb-3 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-900">
                      {l.action.replace(/_/g, ' ')}
                    </span>
                    {l.fromStatus && l.toStatus && (
                      <span className="flex items-center gap-1 text-[10px] text-slate-500">
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${STATUS_CLS[l.fromStatus as FundStatus] ?? 'bg-slate-200 text-slate-500 border-slate-300'}`}
                        >
                          {l.fromStatus}
                        </span>
                        <ChevronRight size={10} />
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${STATUS_CLS[l.toStatus as FundStatus] ?? 'bg-slate-200 text-slate-500 border-slate-300'}`}
                        >
                          {l.toStatus}
                        </span>
                      </span>
                    )}
                  </div>
                  {l.detail && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {l.detail}
                    </p>
                  )}
                  <p className="ovds-caption mt-0.5">
                    {l.performedBy && (
                      <span className="text-slate-400 mr-1">
                        {l.performedBy} ·
                      </span>
                    )}
                    {new Date(l.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );}

// -- Detail slide-over ---------------------------------------------------------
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
export const AUTO_SOURCES = [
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
export const BUSINESS_TYPE_DEFAULTS: Record<string, string[]> = {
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
export const PAYMENT_METHODS = [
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
export const RemittanceModal: React.FC<{
  contribution: Contribution;
  onClose: () => void;
  onSaved: () => void;
}> = ({ contribution: c, onClose, onSaved }) => {
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
const [form, setForm] = useState({
    amount: String(c.levyAmount),
    bankName: '',
    referenceNo: '',
    remittedAt: new Date().toISOString().split('T')[0],
    notes: '' });
const [saving, setSaving] = useState(false);
const [records, setRecords] = useState<RemittanceRecord[]>([]);
useEffect(() => {
    api
      .get(`/disaster-fund/${c.id}/remittances`)
      .then((r: any) => setRecords(r.data.data))
      .catch(() => {});
  }, [c.id]);
const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
if (!form.amount || isNaN(Number(form.amount))) {
      toast.error('Enter a valid amount');
return;
    }
    setSaving(true);
try {
      await api.post(`/disaster-fund/${c.id}/remittances`, {
        ...form,
        amount: Number(form.amount) });
toast.success('Remittance recorded');
      onSaved();
      onClose();
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Failed to record remittance');
    }
finally {
      setSaving(false);
    }
  };
const handleDelete = async (id: string) => {
    try {
      await api.delete(`/disaster-fund/remittances/${id}`);
      setRecords((prev) => prev.filter((r) => r.id !== id));
toast.success('Remittance deleted');
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Failed to delete');
    }
  };
return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <Building2 size={16} className="text-[var(--pro-azure)]" />
            <h2 className="text-base font-semibold text-slate-900">
              Record Bank Remittance
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mx-6 mt-4 bg-white border border-slate-200 rounded-xl shadow-sm p-3">
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-xs font-bold text-slate-900">
                {CATEGORY_LABELS[c.category]}
              </p>
              <p className="text-[10px] text-slate-500">
                {c.period} · {c.description || '—'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-[var(--pro-azure)]">
                ETB {fmt(c.levyAmount)}
              </p>
              <p className="ovds-caption">levy due</p>
            </div>
          </div>
          {records.length > 0 &&
            (() => {
              const paid = records.reduce((s, r) => s + r.amount, 0);
const pct = Math.min((paid / c.levyAmount) * 100, 100);
return (
                <div>
                  <div className="flex justify-between text-[9px] text-slate-400 mb-1">
                    <span>Coverage: ETB {fmt(paid)} paid</span>
                    <span
                      className={
                        pct >= 100
                          ? 'text-[var(--pro-azure)] font-bold'
                          : 'text-amber-600'
                      }
                    >
                      {pct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${pct >= 100 ? 'bg-[var(--pro-azure-50)]0' : 'bg-amber-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })()}
        </div>{' '}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block ovds-label mb-2">
              Payment Method
            </label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {PAYMENT_METHODS.map((m, i) => (
                <button
                  key={m.key}
type="button"
                  onClick={() => setPaymentMethod(m.key)}
                  className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border text-center transition-all ${paymentMethod === m.key ? 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)] text-slate-900' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                  <span className="text-xl leading-none">{m.icon}</span>
                  <span className="text-[9px] font-bold leading-tight">
                    {m.label}
                  </span>
                </button>
              ))}
            </div>
            {paymentMethod === 'TELECOM' && (
              <div className="mt-2 flex items-start gap-2 px-3 py-2 bg-[var(--pro-azure-50)] border border-[var(--pro-azure-100)] rounded-xl">
                <span className="text-[var(--pro-azure)] text-sm">📱</span>
                <p className="text-[10px] text-[var(--pro-azure-dark)]">
                  Enter the Telebirr/CBE Birr transaction reference number
                  below.
                </p>
              </div>
            )}
            {paymentMethod === 'MOBILE_BANKING' && (
              <div className="mt-2 flex items-start gap-2 px-3 py-2 bg-purple-50 border border-purple-500/20 rounded-xl">
                <span className="text-purple-400 text-sm">💳</span>
                <p className="text-[10px] text-purple-300">
                  Enter the mobile banking transaction ID (HelloCash, M-Pesa,
                  etc.) as the reference number.
                </p>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Amount (ETB)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) =>
                  setForm((f) => ({ ...f, amount: e.target.value }))
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-teal-400/50"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Remittance Date
              </label>
              <input
                type="date"
                value={form.remittedAt}
                onChange={(e) =>
                  setForm((f) => ({ ...f, remittedAt: e.target.value }))
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                {paymentMethod === 'TELECOM'
                  ? 'Telecom Provider'
                  : paymentMethod === 'MOBILE_BANKING'
                    ? 'Mobile Service'
                    : 'Bank Name'}
              </label>
              <input
                value={form.bankName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, bankName: e.target.value }))
                }
                placeholder={
                  paymentMethod === 'TELECOM'
                    ? 'e.g. Telebirr / CBE Birr'
                    : paymentMethod === 'MOBILE_BANKING'
                      ? 'e.g. HelloCash, M-Pesa'
                      : 'e.g. Commercial Bank of Ethiopia'
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                {paymentMethod === 'TELECOM'
                  ? 'Transaction Ref.'
                  : paymentMethod === 'MOBILE_BANKING'
                    ? 'Transaction ID'
                    : 'Reference No.'}
              </label>
              <input
                value={form.referenceNo}
                onChange={(e) =>
                  setForm((f) => ({ ...f, referenceNo: e.target.value }))
                }
                placeholder={
                  paymentMethod === 'TELECOM'
                    ? 'Telebirr transaction ref'
                    : paymentMethod === 'MOBILE_BANKING'
                      ? 'Mobile transaction ID'
                      : 'Bank transfer reference'
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              Notes (optional)
            </label>
            <input
              value={form.notes}
              onChange={(e) =>
                setForm((f) => ({ ...f, notes: e.target.value }))
              }
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              placeholder="Additional notes..."
            />
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl bg-white hover:bg-white border border-slate-200 text-slate-600 text-sm font-bold transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] disabled:opacity-50 text-white text-sm font-semibold transition-all shadow-sm"
            >
              <Send size={13} />
              {saving ? 'Saving...' : 'Record Remittance'}
            </button>
          </div>
        </form>
        {records.length > 0 && (
          <div className="px-6 pb-6 space-y-2">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                Previous Remittances
              </p>
              <div className="text-right">
                <span className="text-xs font-mono text-[var(--pro-azure)] font-bold">
                  ETB {fmt(records.reduce((s, r) => s + r.amount, 0))} paid
                </span>
                {records.reduce((s, r) => s + r.amount, 0) < c.levyAmount && (
                  <span className="ml-2 text-xs font-mono text-amber-600">
                    ETB{' '}
                    {fmt(
                      c.levyAmount - records.reduce((s, r) => s + r.amount, 0),
                    )}{' '}
                    remaining
                  </span>
                )}
              </div>
            </div>
            {records.map((r, i) => (
              <div
                key={r.id}
                className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl shadow-sm px-3 py-2.5 group"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-[var(--pro-azure)]">
                      ETB {fmt(r.amount)}
                    </span>
                    {r.bankName && (
                      <span className="text-[10px] text-slate-500">
                        {r.bankName}
                      </span>
                    )}
                    {r.referenceNo && (
                      <span className="text-[10px] text-slate-400 font-mono">
                        #{r.referenceNo}
                      </span>
                    )}
                  </div>
                  <p className="text-[9px] text-slate-400 mt-0.5">
                    {new Date(r.remittedAt).toLocaleDateString()}
                    {r.remittedBy && ` · ${r.remittedBy}`}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(r.id)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-all"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// -- Grade badge ---------------------------------------------------------------
export const GradeBadge: React.FC<{ grade: string; score: number }> = ({
  grade,
  score }) => {
  const colors: Record<string, string> = {
    A: 'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)]',
    B: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] border-[var(--pro-azure)]/40',
    C: 'bg-amber-500/20 text-amber-700 border-amber-500/40',
    D: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure)] border-[var(--pro-azure-light)]',
    F: 'bg-rose-100 text-rose-700 border-rose-500/40',
    'N/A': 'bg-slate-500/20 text-slate-500 border-slate-300' };
return (
    <div
      className={`flex flex-col items-center justify-center w-20 h-20 rounded-2xl border-2 ${colors[grade] ?? colors['N/A']}`}
    >
      <span className="text-3xl font-semibold leading-none">{grade}</span>
      <span className="text-[10px] font-bold mt-0.5 opacity-70">
        {score}/100
      </span>
    </div>
  );}

// -- Notes panel (inside detail slide-over) ------------------------------------
export const NotesPanel: React.FC<{ contributionId: string }> = ({
  contributionId }) => {
  const [notes, setNotes] = useState<FundNote[]>([]);
const [newNote, setNewNote] = useState('');
const [posting, setPosting] = useState(false);
const loadNotes = useCallback(async () => {
    try {
      const r = await api.get(`/disaster-fund/${contributionId}/notes`);
      setNotes(r.data.data);
    }
catch {
      /* silent */
    }
  }, [contributionId]);
useEffect(() => {
    loadNotes();
  }, [loadNotes]);
const post = async () => {
    if (!newNote.trim()) return;
    setPosting(true);
try {
      await api.post(`/disaster-fund/${contributionId}/notes`, {
        content: newNote.trim() });
      setNewNote('');
      loadNotes();
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Failed to post note');
    }
finally {
      setPosting(false);
    }
  };
const del = async (id: string) => {
    try {
      await api.delete(`/disaster-fund/notes/${id}`);
      loadNotes();
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Failed to delete note');
    }
  };
return (
    <div className="space-y-3">
      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
        Notes
      </p>
      <div className="space-y-2 max-h-48 overflow-y-auto">
        {notes.length === 0 && (
          <p className="text-slate-400 text-xs text-center py-3">
            No notes yet.
          </p>
        )}
        {notes.map((n, i) => (
          <div
            key={n.id}
            className="bg-white rounded-xl border border-slate-100 px-3 py-2.5 group relative"
          >
            <p className="text-xs text-slate-600 leading-relaxed">
              {n.content}
            </p>
            <p className="text-[9px] text-slate-400 mt-1.5">
              {n.authorName && (
                <span className="text-slate-400 mr-1">{n.authorName} ·</span>
              )}
              {new Date(n.createdAt).toLocaleString()}
            </p>
            <button
              onClick={() => del(n.id)}
              className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-all"
            >
              <X size={10} />
            </button>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              post();
            }
          }}
          placeholder="Add a note... (Enter to post)"
          maxLength={500}
          className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
        />
        <div className="flex flex-col items-end gap-1">
          <button
            onClick={post}
            disabled={posting || !newNote.trim()}
            className="px-3 py-2 rounded-xl bg-[var(--pro-azure-50)] hover:bg-[var(--pro-azure-100)] text-[var(--pro-azure)] text-xs font-bold transition-all disabled:opacity-40"
          >
            Post
          </button>
          {newNote.length > 0 && (
            <span
              className={`text-[9px] ${newNote.length > 450 ? 'text-amber-600' : 'text-slate-400'}`}
            >
              {newNote.length}/500
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

// -- ERCA Submit Modal ---------------------------------------------------------
export const ERCA_PAYMENT_METHODS = [
  {
    key: 'BANK_TRANSFER',
    label: 'Bank Transfer',
    icon: '🏦',
    hint: 'CBE, Awash, Dashen, Abyssinia...' },
  {
    key: 'TELECOM',
    label: 'Telebirr',
    icon: '📱',
    hint: 'Ethio Telecom / CBE Birr' },
  {
    key: 'MOBILE_BANKING',
    label: 'Mobile Banking',
    icon: '💳',
    hint: 'HelloCash, M-Pesa, etc.' },
  {
    key: 'CASH',
    label: 'Cash',
    icon: '💵',
    hint: 'Direct cash at ERCA office' },
];
export const ErcaSubmitModal: React.FC<{
  submission: ErcaSubmission;
  onClose: () => void;
  onSubmitted: () => void;
}> = ({ submission: sub, onClose, onSubmitted }) => {
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
const [form, setForm] = useState({
    bankName: '',
    paymentReference: '',
    ercaReferenceNo: '',
    notes: '' });
const [submitting, setSubmitting] = useState(false);
const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
try {
      await api.post('/disaster-fund/erca/submit', {
        period: sub.period,
        paymentMethod,
        bankName: form.bankName || undefined,
        paymentReference: form.paymentReference || undefined,
        ercaReferenceNo: form.ercaReferenceNo || undefined,
        notes: form.notes || undefined });
toast.success(`ERCA submission for ${sub.period} submitted successfully`);
      onSubmitted();
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Submission failed');
    }
finally {
      setSubmitting(false);
    }
  };
return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <Globe size={16} className="text-[var(--pro-azure)]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Submit to ERCA
              </h2>
              <p className="text-[10px] text-slate-500">
                Ethiopian Revenue and Customs Authority
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mx-6 mt-5 bg-[var(--pro-azure-50)] border border-[var(--pro-azure)]/20 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-xs font-bold text-slate-500">Period</p>
              <p className="text-lg font-semibold text-slate-900">{sub.period}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold text-slate-500">Total Levy Due</p>
              <p className="text-2xl font-semibold text-[var(--pro-azure)]">
                ETB {fmt(sub.totalLevy)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-white rounded-lg border border-slate-100 p-2">
              <p className="text-[9px] text-slate-400 font-bold uppercase">
                Remitted
              </p>
              <p className="text-xs font-bold text-[var(--pro-azure)] mt-0.5">
                ETB {fmt(sub.totalRemitted)}
              </p>
            </div>
            <div className="bg-white rounded-lg border border-slate-100 p-2">
              <p className="text-[9px] text-slate-400 font-bold uppercase">
                Pending
              </p>
              <p className="text-xs font-bold text-amber-600 mt-0.5">
                ETB {fmt(sub.totalPending)}
              </p>
            </div>
            <div className="bg-white rounded-lg border border-slate-100 p-2">
              <p className="text-[9px] text-slate-400 font-bold uppercase">
                Due Date
              </p>
              <p className="text-xs font-bold text-slate-900 mt-0.5">
                {new Date(sub.dueDate).toLocaleDateString()}
              </p>
            </div>
          </div>
          {sub.totalLevy > 0 && (
            <div className="mt-3">
              <div className="flex justify-between text-[9px] text-slate-400 mb-1">
                <span>Remittance coverage</span>
                <span
                  className={`font-bold ${sub.totalRemitted / sub.totalLevy >= 1 ? 'text-[var(--pro-azure)]' : 'text-amber-600'}`}
                >
                  {((sub.totalRemitted / sub.totalLevy) * 100).toFixed(1)}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-indigo-500 rounded-full transition-all"
                  style={{
                    width: `${Math.min((sub.totalRemitted / sub.totalLevy) * 100, 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block ovds-label mb-2">
              Payment Method to ERCA
            </label>
            <div className="grid grid-cols-2 gap-2">
              {ERCA_PAYMENT_METHODS.map((m, i) => (
                <button
                  key={m.key}
type="button"
                  onClick={() => setPaymentMethod(m.key)}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${paymentMethod === m.key ? 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)] text-slate-900' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                  <span className="text-xl">{m.icon}</span>
                  <div>
                    <p className="text-xs font-bold">{m.label}</p>
                    <p className="text-[9px] text-slate-400 mt-0.5">{m.hint}</p>
                  </div>
                  {paymentMethod === m.key && (
                    <CheckCircle2
                      size={12}
                      className="text-[var(--pro-azure)] ml-auto shrink-0"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                {paymentMethod === 'TELECOM'
                  ? 'Telecom Provider'
                  : paymentMethod === 'MOBILE_BANKING'
                    ? 'Mobile Service'
                    : 'Bank Name'}
              </label>
              <input
                value={form.bankName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, bankName: e.target.value }))
                }
                placeholder={
                  paymentMethod === 'TELECOM'
                    ? 'e.g. Telebirr'
                    : paymentMethod === 'MOBILE_BANKING'
                      ? 'e.g. HelloCash'
                      : 'e.g. Commercial Bank of Ethiopia'
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Payment Reference
              </label>
              <input
                value={form.paymentReference}
                onChange={(e) =>
                  setForm((f) => ({ ...f, paymentReference: e.target.value }))
                }
                placeholder="Transaction / transfer ref"
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              ERCA Reference No. (if available)
            </label>
            <input
              value={form.ercaReferenceNo}
              onChange={(e) =>
                setForm((f) => ({ ...f, ercaReferenceNo: e.target.value }))
              }
              placeholder="ERCA receipt / confirmation number"
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              Notes (optional)
            </label>
            <textarea
              value={form.notes}
              onChange={(e) =>
                setForm((f) => ({ ...f, notes: e.target.value }))
              }
              rows={2}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50 resize-none"
              placeholder="Additional submission notes..."
            />
          </div>
          <div className="bg-[var(--pro-azure-50)] border border-[var(--pro-azure-100)] rounded-xl px-4 py-3 text-[11px] text-[var(--pro-azure-dark)]">
            Submitting will mark all {sub.contributionIds.length} included
            contributions as{' '}
            <span className="font-bold text-[var(--pro-azure)]">REMITTED</span> and
            record this submission in the audit trail.
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl bg-white hover:bg-white border border-slate-200 text-slate-600 text-sm font-bold transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] disabled:opacity-50 text-white text-sm font-semibold transition-all shadow-sm shadow-lg shadow-green-500/20"
            >
              <Send size={13} />
              {submitting
                ? 'Submitting...'
                : `Submit ETB ${fmt(sub.totalLevy)} to ERCA`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );}

// -- Monthly heatmap -----------------------------------------------------------
export const MonthlyHeatmap: React.FC<{
  data: MonthlyHeatmapPoint[];
  year: number;
}> = ({ data, year }) => {
  if (!data.length)
    return (
      <p className="text-slate-400 text-xs text-center py-6">
        No data for {year}.
      </p>
    );
const max = Math.max(...data.map((d, i) => d.total), 1);
const getIntensity = (val: number) => {
    const pct = val / max;
if (pct === 0) return 'bg-white border-slate-100';
if (pct < 0.2) return 'bg-[var(--pro-azure-50)] border-[var(--pro-azure)]/20';
if (pct < 0.4) return 'bg-[var(--pro-azure-100)] border-[var(--pro-azure-100)]';
if (pct < 0.6) return 'bg-[var(--pro-azure-50)]0/35 border-[var(--pro-azure-light)]';
if (pct < 0.8) return 'bg-[var(--pro-azure-50)]/605 border-[var(--pro-azure)]/50';
return 'bg-[var(--pro-azure-50)]0/80 border-[var(--pro-azure)]/70';}
return (
    <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
      {data.map((d, i) => (
        <div
          key={d.label ?? d.month}
          className={`relative group rounded-xl border p-2 text-center cursor-default transition-all hover:scale-105 ${getIntensity(d.total)}`}
        >
          <p className="text-[9px] font-bold text-slate-500">{d.label}</p>
          <p className="text-[10px] font-semibold text-slate-900 mt-0.5">
            {d.count > 0 ? d.count : '—'}
          </p>
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-white border border-slate-300 rounded-xl px-3 py-2 text-left whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-20 shadow-xl min-w-[140px]">
            <p className="text-xs font-semibold text-slate-900 mb-1">
              {d.label} {year}
            </p>
            <p className="text-[10px] text-[var(--pro-azure)]">
              Total: ETB {fmt(d.total)}
            </p>
            <p className="text-[10px] text-[var(--pro-azure)]">
              Remitted: ETB {fmt(d.remitted)}
            </p>
            {d.pending > 0 && (
              <p className="text-[10px] text-amber-600">
                Pending: ETB {fmt(d.pending)}
              </p>
            )}
            {d.overdue > 0 && (
              <p className="text-[10px] text-rose-600">
                Overdue: ETB {fmt(d.overdue)}
              </p>
            )}
            {d.topCategory && (
              <p className="text-[9px] text-slate-400 mt-1">
                Top:{' '}
                {CATEGORY_LABELS[d.topCategory as FundCategory] ??
                  d.topCategory}
              </p>
            )}
            <p className="ovds-caption">{d.count} records</p>
          </div>
        </div>
      ))}
    </div>
  );}

// -- Progress ring -------------------------------------------------------------
export const ProgressRing: React.FC<{
  pct: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
}> = ({ pct, size = 64, stroke = 6, color = '#f97316', label }) => {
  const r = (size - stroke) / 2;
const circ = 2 * Math.PI * r;
const offset = circ - (Math.min(pct, 100) / 100) * circ;
return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#1e293b"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.7s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs font-semibold text-slate-900 leading-none">
          {Math.round(pct)}%
        </span>
        {label && (
          <span className="text-[8px] text-slate-400 mt-0.5 font-bold uppercase tracking-wide">
            {label}
          </span>
        )}
      </div>
    </div>
  );}

// -- Fund health widget --------------------------------------------------------
export const FundHealthWidget: React.FC<{
  summary: Summary | null;
  loading: boolean;
}> = ({ summary, loading }) => {
  if (loading || !summary) return <Skeleton className="h-28" />;
const remRate =
    summary.totalLevy > 0
      ? (summary.totalRemitted / summary.totalLevy) * 100
      : 100;
const ovdRate =
    summary.count.total > 0
      ? (summary.count.overdue / summary.count.total) * 100
      : 0;
const score = Math.max(0, Math.round(remRate * 0.7 - ovdRate * 1.5));
const grade =
    score >= 90
      ? 'A'
      : score >= 75
        ? 'B'
        : score >= 60
          ? 'C'
          : score >= 40
            ? 'D'
            : 'F';
const color =
    score >= 90
      ? '#00E784'
      : score >= 75
        ? '#00E784'
        : score >= 60
          ? '#f59e0b'
          : score >= 40
            ? '#f97316'
            : '#ef4444';
const label =
    score >= 90
      ? 'Excellent'
      : score >= 75
        ? 'Good'
        : score >= 60
          ? 'Fair'
          : score >= 40
            ? 'Poor'
            : 'Critical';
return (
    <div className="flex items-center gap-5">
      <ProgressRing pct={score} size={72} stroke={7} color={color} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-2xl font-semibold" style={{ color }}>
            {grade}
          </span>
          <span className="text-sm font-bold text-slate-900">{label}</span>
        </div>
        <div className="space-y-1">
          {[
            {
              label: 'Remittance rate',
              val: remRate,
              color:
                remRate >= 80
                  ? 'bg-[var(--pro-azure-50)]0'
                  : remRate >= 50
                    ? 'bg-amber-500'
                    : 'bg-rose-500' },
            {
              label: 'Overdue rate',
              val: ovdRate,
              color:
                ovdRate === 0
                  ? 'bg-[var(--pro-azure-50)]0'
                  : ovdRate < 10
                    ? 'bg-amber-500'
                    : 'bg-rose-500',
              invert: true },
          ].map((s, i) => (
            <div key={s.label}>
              <div className="flex justify-between text-[9px] text-slate-400 mb-0.5">
                <span>{s.label}</span>
                <span
                  className={
                    s.invert
                      ? s.val === 0
                        ? 'text-[var(--pro-azure)]'
                        : s.val < 10
                          ? 'text-amber-600'
                          : 'text-rose-600'
                      : s.val >= 80
                        ? 'text-[var(--pro-azure)]'
                        : s.val >= 50
                          ? 'text-amber-600'
                          : 'text-rose-600'
                  }
                >
                  {s.val.toFixed(1)}%
                </span>
              </div>
              <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${s.color}`}
                  style={{ width: `${Math.min(s.val, 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );}

// -- ERCA compliance history chart ---------------------------------------------
export const ErcaComplianceChart: React.FC<{ data: ErcaComplianceYear[] }> = ({
  data }) => {
  if (!data.length)
    return (
      <p className="text-slate-400 text-xs text-center py-6">
        No compliance data.
      </p>
    );
return (
    <div className="space-y-3">
      {data.map((d, i) => (
        <div key={d.year} className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 w-12">{d.year}</span>
            <div className="flex gap-3 text-[10px]">
              <span className="text-[var(--pro-azure)]">
                Compliance: {d.complianceRate}%
              </span>
              <span className="text-[var(--pro-azure)]">On-time: {d.onTimeRate}%</span>
              <span className="text-slate-500">
                {d.submitted}/{d.total} submitted
              </span>
              <span className="text-[var(--pro-azure)] font-mono">
                ETB {fmt(d.totalLevy)}
              </span>
            </div>
          </div>
          <div className="w-full h-4 bg-slate-200 rounded-lg overflow-hidden flex gap-px">
            <div
              className="h-full bg-[var(--pro-azure-50)]0/70 rounded-l-lg transition-all"
              style={{ width: `${d.complianceRate}%` }}
              title={`Submitted: ${d.complianceRate}%`}
            />
            <div
              className="h-full bg-[var(--pro-azure-50)]0 transition-all"
              style={{
                width: `${Math.max(0, d.onTimeRate - d.complianceRate)}%` }}
              title="On-time bonus"
            />
          </div>
          <div className="flex gap-3 text-[9px] text-slate-400">
            <span>{d.acknowledged} acknowledged</span>
            <span>{d.onTime} on-time</span>
            <span>{d.total - d.submitted} pending/missed</span>
          </div>
        </div>
      ))}
      <div className="flex gap-4 pt-1">
        {[
          ['bg-[var(--pro-azure-50)]0/70', 'Submitted'],
          ['bg-[var(--pro-azure-50)]0', 'On-time'],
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

// -- Regulatory Compliance Timeline -------------------------------------------
export const ComplianceTimeline: React.FC = () => {
  const deadlines = [
    {
      label: 'VAT Monthly Filing',
      date: '2026-04-30',
      type: 'VAT',
      status: 'PENDING',
      desc: 'Monthly VAT return for March 2026 due by end of April.' },
    {
      label: 'Income Tax Withholding',
      date: '2026-04-30',
      type: 'TAX',
      status: 'OVERDUE',
      desc: '2% Income tax withholding for March 2026 must be remitted.' },
    {
      label: 'Disaster Fund (Q1)',
      date: '2026-04-15',
      type: 'FUND',
      status: 'SUBMITTED',
      desc: 'Quarterly levy for Jan-Mar 2026 submitted to ERCA.' },
    {
      label: 'Business License Renewal',
      date: '2026-06-30',
      type: 'LICENSE',
      status: 'UPCOMING',
      desc: 'Annual trade license renewal period begins.' },
    {
      label: 'Employee Pension',
      date: '2026-04-15',
      type: 'PAYROLL',
      status: 'PENDING',
      desc: 'Pension contributions for March 2026 payroll.' },
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
return (
    <div className="space-y-4">
      {deadlines.map((d, i) => {
        const isPast =
          new Date(d.date) < new Date() && d.status !== 'SUBMITTED';
return (
          <div key={i} className="flex gap-4 group">
            <div className="flex flex-col items-center">
              <div
                className={`w-3 h-3 rounded-full border-2 border-slate-200 z-10 ${
                  d.status === 'SUBMITTED'
                    ? 'bg-[var(--pro-azure-50)]0'
                    : isPast
                      ? 'bg-rose-500'
                      : 'bg-slate-400'
                }`}
              />
              {i < deadlines.length - 1 && (
                <div className="w-px flex-1 bg-slate-200 my-1" />
              )}
            </div>
            <div
              className={`flex-1 pb-6 transition-all ${isPast ? 'opacity-100' : 'opacity-80 group-hover:opacity-100'}`}
            >
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                  {d.label}
                </p>
                <span className="text-[10px] font-mono text-slate-400">
                  {new Date(d.date).toLocaleDateString()}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed mb-2">
                {d.desc}
              </p>
              <div className="flex gap-2">
                <span
                  className={`text-[8px] font-semibold px-2 py-0.5 rounded-full border ${
                    d.status === 'SUBMITTED'
                      ? 'bg-[var(--pro-azure-50)] text-[var(--pro-azure)] border-[var(--pro-azure)]/20'
                      : d.status === 'OVERDUE' || isPast
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-white text-slate-400 border-slate-200'
                  }`}
                >
                  {isPast ? 'OVERDUE' : d.status}
                </span>
                <span className="text-[8px] font-semibold px-2 py-0.5 rounded-full bg-white text-slate-500 border border-slate-200 uppercase tracking-tighter">
                  {d.type}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// -- Main component ------------------------------------------------------------