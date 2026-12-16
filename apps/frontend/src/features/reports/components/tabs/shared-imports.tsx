/* eslint-disable */
/**
 * Shared imports barrel for Reports tab components.
 * All tabs import from here to avoid repetition and to ensure a single
 * source of truth for the common dependency set.
 */
export { default as React } from 'react';
export { useState, useEffect, useCallback } from 'react';
export {
  Scale, TrendingUp, Wallet, Layers, BookOpen, BarChart3,
  ArrowUpRight, ArrowDownRight, CreditCard, Receipt, Building2,
  FileText, Briefcase, Banknote, Activity, ExternalLink,
  RefreshCw, Filter, PiggyBank, PieChart, Shield,
  Printer, Download, CheckCircle, AlertTriangle,
  AlertCircle, Clock, ChevronDown, ChevronRight,
  GitBranch, ShieldCheck, Database, TrendingDown, XCircle,
} from 'lucide-react';
export { default as DOMPurify } from 'dompurify';
export {
  AppPage, AppTabs, AppKpi, AppTable, AppTh, AppTd, AppTr,
  Btn, Card, Icon, StatusBadge, Amount, EthTaxBadge,
  FormField, Input, Select, Modal, EmptyState, Skeleton, prompt,
} from '../../../../components/ui';
export { useTranslation } from 'react-i18next';
export { default as api } from '../../../../services/api';
export { default as toast } from 'react-hot-toast';
export { downloadBlob } from '../../../../utils/download';
export {
  useDeferredTax, postDeferredTaxEntry,
  useIfrs15Schedule, useIfrs15ComplianceCheck,
  useArAgingFull, useApAgingFull, runDunning, postEclProvision,
  useApprovalRules, usePendingApprovals, approveRequest, rejectRequest, seedApprovalRules,
  useConsolidation,
} from '../../../../services/reportsApi';
export type {
  DeferredTaxSummary,
  EquityMovementStatement,
  EclSummary,
  Ifrs15ComplianceCheck,
  AgingReport,
  DunningResult,
  ApprovalRequest,
  ConsolidatedStatements,
} from '../../../../services/reportsApi';
export type {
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

export const formatReportCurrency = (n: number, currency: string, decimals = 2): string =>
  `${currency} ${Number(n).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
