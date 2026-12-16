/* eslint-disable */
// Extracted from DisasterFund.tsx — types, constants, fmt helpers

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

// -- Types ---------------------------------------------------------------------
export type FundStatus = 'PENDING' | 'REMITTED' | 'OVERDUE';
export type SortDir = 'asc' | 'desc';
export type FundCategory =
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
export interface Contribution {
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
export interface Summary {
  totalLevy: number;
  totalRemitted: number;
  totalPending: number;
  totalOverdue: number;
  byCategory: Record<string, number>;
  count: { total: number; remitted: number; pending: number; overdue: number };
}
export interface TrendPoint {
  period: string;
  total: number;
  remitted: number;
  pending: number;
  overdue: number;
}
export interface LevyRule {
  category: string;
  description: string;
  exampleBase: number;
  exampleLevy: number;
  isQuarterly: boolean;
}
export interface AuditEntry {
  id: string;
  contributionId: string;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  performedBy?: string;
  detail?: string;
  createdAt: string;
}
export interface ScheduleEntry {
  id: string;
  year: number;
  quarter: number;
  category: string;
  dueDate: string;
  estimatedLevy: number;
  status: string;
  notes?: string;
}
export interface QuarterSummary {
  quarter: number;
  period: string;
  total: number;
  remitted: number;
  pending: number;
  overdue: number;
  count: number;
}
export interface CalcRow {
  id: string;
  category: FundCategory;
  label: string;
  baseAmount: string;
  levyAmount: number | null;
}
export interface FundNote {
  id: string;
  contributionId: string;
  content: string;
  authorName?: string;
  createdAt: string;
}
export interface TargetRow {
  category: string;
  targetAmount: number;
  actualTotal: number;
  remitted: number;
  variance: number;
  pctOfTarget: number | null;
  targetId: string | null;
  notes: string | null;
}
export interface ComplianceScore {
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
export interface UpcomingDue {
  id: string;
  category: FundCategory;
  description?: string;
  levyAmount: number;
  period: string;
  dueDate: string;
}
export interface RemittanceRecord {
  id: string;
  contributionId: string;
  amount: number;
  bankName?: string;
  referenceNo?: string;
  remittedAt: string;
  remittedBy?: string;
  notes?: string;
}
export interface YearComparison {
  year: number;
  total: number;
  remitted: number;
  pending: number;
  overdue: number;
  count: number;
}
export interface SavedReport {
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
export interface DrillDown {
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
export type ErcaStatus = 'PENDING' | 'SUBMITTED' | 'ACKNOWLEDGED' | 'FAILED';
export interface ErcaSubmission {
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
export interface ErcaPayload {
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
export interface ErcaDashboardStats {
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
export interface ForecastResult {
  nextPeriod: string;
  nextDueDate: string;
  daysUntilDue: number;
  totalForecast: number;
  forecasts: { category: string; forecastLevy: number }[];
  basedOnPeriods: string[];
}
export interface NextDue {
  period: string;
  dueDate: string;
  daysLeft: number;
  isUrgent: boolean;
  isOverdue: boolean;
}
export interface MonthlyHeatmapPoint {
  month: number;
  label: string;
  total: number;
  remitted: number;
  pending: number;
  overdue: number;
  count: number;
  topCategory: string | null;
}
export interface ErcaComplianceYear {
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
