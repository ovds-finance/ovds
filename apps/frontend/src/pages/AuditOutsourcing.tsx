import { AppPage, Skeleton } from '@ovds/ui';
import {
  AlertTriangle, ArrowRight, Award, BarChart3, BookOpen, Building2,
  Calendar, CalendarClock, CheckCircle2, CheckSquare, ChevronDown,
  ChevronRight, ChevronUp, ClipboardList, Clock, Copy, DollarSign,
  Download, Edit2, ExternalLink, FileCheck, FileText, Mail,
  MessageSquare, Paperclip, Phone, Plus, Printer, RefreshCw,
  Send, ShieldAlert, Square, Star, Trash2, TrendingUp, Upload,
  UserCheck, Users, X, Zap,
} from 'lucide-react';
import React, { useState, useEffect, useCallback, useMemo, useRef, } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import EntitlementGate from '../components/entitlementGate';
import { useBusiness } from '../context/businessContext';
import { useDebounce, useKeyboardShortcut, useLocalStorage, useLastRefreshed, useEscapeKey } from '../hooks';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAuth } from '../rbac/AuthContext';
import api from '../services/api';
import { confirm } from '../utils/confirm';
import { downloadCSV } from '../utils/download';


// -- Types ---------------------------------------------------------------------
type FirmStatus = 'ACTIVE' | 'INACTIVE';
type EngagementStatus = | 'CONSULTATION' | 'PLANNING' | 'FIELDWORK' | 'REPORTING' | 'FOLLOWUP' | 'COMPLETED';
type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
type ViewMode = 'list' | 'board';
type TabType = 'engagements' | 'firms' | 'analytics' | 'readiness';
type AuditType = 'FINANCIAL_STATEMENT' | 'COMPLIANCE' | 'RISK_ASSESSMENT' | 'INTERNAL_CONTROL' | 'TAX_COMPLIANCE' | 'INTERNAL' | 'OTHER';
type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
interface AuditFirm { id: string; name: string; contactPerson?: string; email?: string; phone?: string; industry?: string; notes?: string; status: FirmStatus; rating?: number; createdAt: string; _count?: { engagements: number };}
interface Attachment { id: string; filename: string; mimeType: string; fileSize: number; description?: string; createdAt: string; uploadedBy?: string;}
interface AuditEngagement { id: string; firmId?: string | null; title: string; scope?: string; status: EngagementStatus; auditType?: AuditType; riskLevel?: RiskLevel; startDate?: string; endDate?: string; notes?: string; reportSummary?: string; budget?: number; actualCost?: number; referenceDocUrl?: string; createdAt: string; firm?: { id: string; name: string } | null; _count?: { findings: number; comments: number }; attachments?: Attachment[];}
interface AuditComment { id: string; engagementId: string; content: string; authorName?: string; createdAt: string;}
interface AuditFinding { id: string; engagementId: string; title: string; description?: string; severity: Severity; recommendation?: string; resolution?: string; status: string; dueDate?: string; assignedTo?: string; referenceDocUrl?: string; createdAt: string; attachments?: Attachment[];}
interface Analytics { byStatus: Record<string, number>; byType: Record<string, number>; findingsBySeverity: Record<string, number>; findingsByStatus: Record<string, number>; totalBudget: number; totalActual: number; monthlyTrend: { label: string; count: number }[];}
interface Stats { firms: number; totalEngagements: number; active: number; completed: number; openFindings: number; overdue: number; criticalFindings: number;}

// -- Constants -----------------------------------------------------------------

// ─── Extracted feature modules ──────────────────────────────────────────────
import {
  ENGAGEMENT_STEPS, ENGAGEMENT_LABELS, ENGAGEMENT_COLORS, ENGAGEMENT_DOT,
  ENGAGEMENT_BORDER, SEVERITY_COLORS, FINDING_STATUS_COLORS,
  AUDIT_TYPE_LABELS, AUDIT_TYPE_COLORS, RISK_COLORS,
} from '../features/compliance/audit-outsourcing/audit-constants';
import {
  Badge, ProgressBar, SeverityBar, StarRating, CommentsPanel,
  AuditAttachmentManager, BestPracticesPanel, FirmModal, FirmDrawer,
  EngagementModal, FindingModal, FindingsPanel, KanbanBoard, TimelineView,
} from '../features/compliance/audit-outsourcing/audit-components';

const ENGAGEMENT_STEPS: EngagementStatus[] = [ 'CONSULTATION', 'PLANNING', 'FIELDWORK', 'REPORTING', 'FOLLOWUP', 'COMPLETED',];
const ENGAGEMENT_LABELS: Record<EngagementStatus, string> = { CONSULTATION: 'Consultation', PLANNING: 'Planning', FIELDWORK: 'Fieldwork', REPORTING: 'Reporting', FOLLOWUP: 'Follow-up', COMPLETED: 'Completed' };
const ENGAGEMENT_COLORS: Record<EngagementStatus, string> = { CONSULTATION: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300', PLANNING: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300', FIELDWORK: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', REPORTING: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300', FOLLOWUP: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300', COMPLETED: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300' };
const ENGAGEMENT_DOT: Record<EngagementStatus, string> = { CONSULTATION: 'bg-teal-500', PLANNING: 'bg-[var(--pro-azure-50)]0', FIELDWORK: 'bg-amber-500', REPORTING: 'bg-orange-500', FOLLOWUP: 'bg-cyan-500', COMPLETED: 'bg-[var(--pro-azure-50)]0' };
const ENGAGEMENT_BORDER: Record<EngagementStatus, string> = { CONSULTATION: 'border-t-teal-400', PLANNING: 'border-t-[var(--pro-azure)]', FIELDWORK: 'border-t-amber-400', REPORTING: 'border-t-orange-400', FOLLOWUP: 'border-t-cyan-400', COMPLETED: 'border-t-[var(--pro-azure)]' };
const SEVERITY_COLORS: Record<Severity, string> = { LOW: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300', MEDIUM: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', HIGH: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300', CRITICAL: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' };
const FINDING_STATUS_COLORS: Record<string, string> = { OPEN: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300', IN_PROGRESS: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', RESOLVED: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300' };
const INPUT_CLS = 'w-full border border-slate-200 dark:border-slate-600 rounded-xl px-3 py-2 text-sm bg-white dark:bg-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400';
const AUDIT_TYPE_LABELS: Record<AuditType, string> = { FINANCIAL_STATEMENT: 'Financial Statement', COMPLIANCE: 'Compliance', RISK_ASSESSMENT: 'Risk Assessment', INTERNAL_CONTROL: 'Internal Control', TAX_COMPLIANCE: 'Tax Compliance', INTERNAL: 'Internal Audit', OTHER: 'Other' };
const AUDIT_TYPE_COLORS: Record<AuditType, string> = { FINANCIAL_STATEMENT: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300', COMPLIANCE: 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300', RISK_ASSESSMENT: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300', INTERNAL_CONTROL: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300', TAX_COMPLIANCE: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', INTERNAL: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300', OTHER: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300' };
const RISK_COLORS: Record<RiskLevel, string> = { LOW: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300', MEDIUM: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', HIGH: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' };
const fmt = (n: number) => new Intl.NumberFormat().format(n);// Best-practice checklist items (static, no backend needed)
const BEST_PRACTICES = [ 'Define clear audit objectives and scope before engagement', 'Select a firm with proven industry expertise', 'Ensure data security protocols are agreed upon in writing', 'Schedule regular check-ins throughout the audit process', 'Review the audit report thoroughly before filing', 'Track all findings and assign owners for remediation', 'Prepare documentation and records well in advance', 'Follow up on all open findings within 30 days',];

// -- Helpers -------------------------------------------------------------------
const isOverdue = (eng: AuditEngagement) => eng.status !== 'COMPLETED' && !!eng.endDate && new Date(eng.endDate) < new Date();
const daysLeft = (endDate: string) => Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000);
const fmtDate = (d: string) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

// -- Shared UI -----------------------------------------------------------------
interface BadgeProps {
  label: string;
  className?: string;
}

const AuditOutsourcing: React.FC = () => { const { selectedCompanyId } = useBusiness();
const { t } = useTranslation();
usePageTitle('Audit Outsourcing & Internal Audit');
const { user } = useAuth();
  const canWrite = user?.role === 'ADMIN' || user?.role === 'OVDS' || user?.role === 'AUDITOR' || user?.role === 'EXTERNAL_AUDITOR';
const isAdmin = user?.role === 'ADMIN';
const [tab, setTab] = useState<TabType>('engagements');
const [viewMode, _setViewMode] = useLocalStorage<ViewMode>( 'audit_view_mode', 'list', );
const [showTimeline, _setShowTimeline] = useLocalStorage<boolean>( 'audit_show_timeline', false, );
const { touch, label: _refreshLabel } = useLastRefreshed();
const [stats, setStats] = useState<Stats | null>(null);
const [analytics, setAnalytics] = useState<Analytics | null>(null);
const [firms, setFirms] = useState<AuditFirm[]>([]);
const [engagements, setEngagements] = useState<AuditEngagement[]>([]);
const [loading, setLoading] = useState(true);
const [rawSearch, setRawSearch] = useState('');
const search = useDebounce(rawSearch, 250);
const searchRef = useRef<HTMLInputElement>(null);
const [statusFilter, setStatusFilter] = useState<EngagementStatus | 'ALL'>( 'ALL', );
const [showOverdueOnly, setShowOverdueOnly] = useState(false);
const [firmModal, setFirmModal] = useState(false);
const [editFirm, setEditFirm] = useState<AuditFirm | null>(null);
const [firmDrawer, setFirmDrawer] = useState<AuditFirm | null>(null);
const [engModal, setEngModal] = useState(false);
const [editEng, setEditEng] = useState<AuditEngagement | null>(null);
const [findingsEng, setFindingsEng] = useState<AuditEngagement | null>(null);
const [commentsEng, setCommentsEng] = useState<AuditEngagement | null>(null);
const [advancing, setAdvancing] = useState<string | null>(null);
const [duplicating, setDuplicating] = useState<string | null>(null);
const [_exporting, setExporting] = useState(false);
const [showChecklist, setShowChecklist] = useState(false);
const [showShortcuts, setShowShortcuts] = useState(false);
const [attachmentData, setAttachmentData] = useState<{ id: string;
type: 'AuditEngagement' | 'AuditFinding'; title: string; } | null>(null);
const [detailEng, setDetailEng] = useState<AuditEngagement | null>(null);
const anyModalOpen = firmModal || !!firmDrawer || engModal || !!findingsEng || !!commentsEng || showChecklist || showShortcuts || !!detailEng;
const load = useCallback(async () => { setLoading(true);
try { const [statsRes, firmsRes, engsRes, analyticsRes] = await Promise.all([ api.get('/audit-outsourcing/stats'), api.get('/audit-outsourcing/firms'), api.get('/audit-outsourcing/engagements'), api.get('/audit-outsourcing/analytics'), ]); setStats(statsRes.data?.data ?? statsRes.data); const _firms = firmsRes.data?.data ?? firmsRes.data; setFirms(Array.isArray(_firms) ? _firms : []); const _engs = engsRes.data?.data ?? engsRes.data; setEngagements(Array.isArray(_engs) ? _engs : []); setAnalytics(analyticsRes.data?.data ?? analyticsRes.data); touch(); }
catch { toast.error('Failed to load audit data'); }
finally { setLoading(false); } }, [touch]);
useEffect(() => { load(); }, [load]);
// Keyboard shortcuts
useKeyboardShortcut({ key: 'n', handler: () => { if (anyModalOpen) return; if (tab === 'firms') { setEditFirm(null); setFirmModal(true); } else { setEditEng(null); setEngModal(true); } }});
useKeyboardShortcut({ key: 'r', handler: () => { if (!anyModalOpen) load(); } }); useKeyboardShortcut({ key: 'e', handler: () => { if (!anyModalOpen && tab === 'engagements') exportEngagements(); } }); useKeyboardShortcut({ key: '/', handler: () => { searchRef.current?.focus(); }, ignoreInputs: false }); useKeyboardShortcut({ key: '?', handler: () => { if (!anyModalOpen) setShowShortcuts(true); } });
const deleteFirm = async (id: string) => { if (!await confirm({ title: 'Delete Firm', message: 'Delete this audit firm? All engagements will be removed.', variant: 'danger' })) return;
try { await api.delete(`/audit-outsourcing/firms/${id}`);
toast.success('Firm deleted'); load(); }
catch { toast.error('Failed to delete firm'); } };
const deleteEngagement = async (id: string) => { if (!await confirm({ title: 'Delete Engagement', message: 'Delete this engagement?', variant: 'danger' })) return;
try { await api.delete(`/audit-outsourcing/engagements/${id}`);
toast.success('Engagement deleted'); load(); }
catch { toast.error('Failed to delete engagement'); } };
const advanceEngagement = async (id: string) => { setAdvancing(id);
try { const res = await api.patch(`/audit-outsourcing/engagements/${id}/advance`); setEngagements((prev) => prev.map((e, _i) => e.id === id ? { ...e, status: res.data.status } : e));
toast.success(`Advanced to ${ENGAGEMENT_LABELS[res.data.status as EngagementStatus]}`); }
catch { toast.error('Failed to advance status'); }
finally { setAdvancing(null); } };
const duplicateEngagement = async (id: string) => { setDuplicating(id);
try { const res = await api.post(`/audit-outsourcing/engagements/${id}/duplicate`); setEngagements((prev) => [res.data, ...prev]);
toast.success('Engagement duplicated'); }
catch { toast.error('Failed to duplicate'); }
finally { setDuplicating(null); } };
const exportEngagements = async () => { setExporting(true);
try { const res = await api.get('/audit-outsourcing/engagements/export', { responseType: 'text' }); downloadCSV(res.data, 'audit-engagements.csv');
toast.success('Exported'); }
catch { toast.error('Export failed'); }
finally { setExporting(false); } };
const _exportFirms = async () => { try { const res = await api.get('/audit-outsourcing/firms/export', { responseType: 'text' }); downloadCSV(res.data, 'audit-firms.csv');
toast.success('Firms exported'); }
catch { toast.error('Export failed'); } };
const filteredFirms = useMemo(() => firms.filter((f) => !search || f.name.toLowerCase().includes(search.toLowerCase()) || f.contactPerson?.toLowerCase().includes(search.toLowerCase()) || f.industry?.toLowerCase().includes(search.toLowerCase()) ), [firms, search]);
const filteredEngagements = useMemo(() => engagements.filter((e) => { if (search && !e.title.toLowerCase().includes(search.toLowerCase()) && !e.firm?.name.toLowerCase().includes(search.toLowerCase())) return false;
if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
if (showOverdueOnly && !isOverdue(e)) return false;
return true; }), [engagements, search, statusFilter, showOverdueOnly]);
const _overdueCount = useMemo(() => engagements.filter(isOverdue).length, [engagements]);
const _completionRate2 = stats?.totalEngagements ? Math.round((stats.completed / stats.totalEngagements) * 100) : 0;
return (
    <AppPage
      title="Audit Outsourcing & Internal Audit"
      subtitle="Manage audit firms, engagements, and findings"
      icon={<ClipboardList size={16} />}
      iconBg="bg-violet-500"
      actions={
        <div className="flex items-center gap-2">
          <button onClick={() => setShowChecklist(true)} className="flex items-center gap-2 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <BookOpen size={13} /> Checklist
          </button>
          <button onClick={load} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-slate-500">
            <RefreshCw size={14} />
          </button>
          {canWrite && (
            <button onClick={() => tab === 'firms' ? (setEditFirm(null), setFirmModal(true)) : (setEditEng(null), setEngModal(true))}
              className="flex items-center gap-2 px-3 py-2 bg-violet-500 hover:bg-violet-600 text-white rounded-xl text-xs font-bold transition-colors">
              <Plus size={13} /> {tab === 'firms' ? 'Add Firm' : 'New Engagement'}
            </button>
          )}
        </div>
      }
    >
      <div className="bg-gradient-to-r from-slate-50 to-violet-50 dark:from-slate-900 dark:to-violet-950/30 border border-slate-200 dark:border-slate-700 rounded-2xl px-5 py-3 flex flex-wrap items-center gap-3">
        <span className="text-[10px] font-medium text-violet-600 dark:text-violet-400 uppercase tracking-wider shrink-0">Audit Chain</span>
        {['Consultation', 'Planning', 'Fieldwork', 'Reporting', 'Follow-up', 'Completed'].map((step, i, arr) => (
          <React.Fragment key={step}>
            <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 whitespace-nowrap">{step}</span>
            {i < arr.length - 1 && <span className="text-slate-300 dark:text-slate-600 text-xs">→</span>}
          </React.Fragment>
        ))}
        <span className="ml-auto text-[9px] font-bold text-violet-500 dark:text-violet-400 hidden sm:block">ERCA audit-ready · Findings tracked · PDF cert</span>
      </div>
      {/* Tab + filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
          {(['engagements', 'firms', 'analytics', 'readiness'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors capitalize ${tab === t ? 'bg-white dark:bg-slate-700 text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
              {t}
            </button>
          ))}
        </div>
        {tab === 'engagements' && (
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as any)}
            className="border border-slate-200 dark:border-slate-600 rounded-xl px-3 py-2 text-xs font-bold bg-white dark:bg-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400">
            <option value="ALL">All Statuses</option>
            {ENGAGEMENT_STEPS.map(s => <option key={s} value={s}>{ENGAGEMENT_LABELS[s]}</option>)}
          </select>
        )}
        <div className="flex-1 min-w-48">
          <input value={rawSearch} onChange={e => setRawSearch(e.target.value)} placeholder="Search engagements, firms…"
            className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-teal-400/20" />
        </div>
      </div>
      <div className="ovds-widget-card overflow-hidden shadow-sm">
        {/* Engagement status split bar */}
        {!loading && (stats?.totalEngagements ?? 0) > 0 && (
          <div className="flex h-1.5">
            <div className="bg-[var(--pro-azure-50)]0 transition-all duration-700" style={{ width: `${Math.round(((stats?.completed ?? 0) / (stats?.totalEngagements ?? 1)) * 100)}%` }} />
            <div className="bg-amber-400 transition-all duration-700" style={{ width: `${Math.round(((stats?.active ?? 0) / (stats?.totalEngagements ?? 1)) * 100)}%` }} />
            <div className="bg-rose-400 transition-all duration-700" style={{ width: `${Math.round(((stats?.criticalFindings ?? 0) / Math.max(stats?.totalEngagements ?? 1, 1)) * 10)}%` }} />
            <div className="bg-slate-200 dark:bg-slate-700 flex-1" />
          </div>
        )}
        {loading ? (
          <div className="p-4"><Skeleton.StatsRow count={6} /></div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Audit Firms',       value: stats?.firms ?? 0,             color: 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]' },
              { label: 'Engagements',       value: stats?.totalEngagements ?? 0,  color: 'text-violet-600 dark:text-violet-400' },
              { label: 'Active',            value: stats?.active ?? 0,            color: 'text-amber-600 dark:text-amber-400' },
              { label: 'Completed',         value: stats?.completed ?? 0,         color: 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]' },
              { label: 'Open Findings',     value: stats?.openFindings ?? 0,      color: (stats?.openFindings ?? 0) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400' },
              { label: 'Critical',          value: stats?.criticalFindings ?? 0,  color: (stats?.criticalFindings ?? 0) > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-400' },
            ].map(s => (
              <div key={s.label} className="p-3">
                <div className={`flex items-center gap-1 ${s.color} mb-1`}>
                  <span className="text-[10px] font-medium uppercase tracking-wider">{s.label}</span>
                </div>
                <p className={`text-lg font-bold tabular-nums ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>
        )}
      </div>
      {!loading && ((stats?.overdue ?? 0) > 0 || (stats?.criticalFindings ?? 0) > 0) && (<div className="flex items-center gap-3 flex-wrap p-3 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-xl">
<ShieldAlert size={15} className="text-rose-500 shrink-0" /><div className="flex items-center gap-4 flex-wrap text-xs">{(stats?.overdue ?? 0) > 0 && <span className="font-bold text-rose-700 dark:text-rose-300">{stats!.overdue} overdue</span>}{(stats?.criticalFindings ?? 0) > 0 && <span className="font-bold text-rose-700 dark:text-rose-300">{stats!.criticalFindings} critical findings</span>}</div><button onClick={() => { setShowOverdueOnly(true); setTab("engagements"); }} className="ml-auto text-xs font-bold text-rose-600 hover:underline">View overdue →</button></div>)}
      {tab === "engagements" && showTimeline && !loading && <TimelineView engagements={filteredEngagements} />}
      {tab === "firms" && (<div className="ovds-grid-layout cols-3">{loading ? Array.from({ length: 3 }).map((_, i) =>
<Skeleton.Card key={i} />) : filteredFirms.length === 0 ? (<div className="col-span-full flex flex-col items-center py-20 gap-3 text-slate-400">
<Building2 size={40} className="opacity-20" /><p className="text-sm">No audit firms yet.{canWrite && " Add one to get started."}</p></div>) : filteredFirms.map((firm) => (<div key={firm.id} className="ovds-widget-card p-5 space-y-3 hover:shadow-md transition-shadow cursor-pointer group" onClick={() => setFirmDrawer(firm)}><div className="flex items-start justify-between gap-2"><div className="flex items-center gap-3 flex-1 min-w-0"><div className="w-9 h-9 rounded-xl bg-[var(--pro-azure-50)] dark:bg-green-950/20 flex items-center justify-center text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] font-semibold shrink-0">{firm.name[0]}</div><div className="min-w-0"><p className="font-semibold text-slate-800 dark:text-white truncate">{firm.name}</p>{firm.industry && <p className="text-xs text-slate-500 truncate">{firm.industry}</p>}{(firm.rating ?? 0) > 0 && <StarRating value={firm.rating ?? 0} readonly />}</div></div><div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
<Badge label={firm.status} className={firm.status === "ACTIVE" ? "bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)]" : "bg-slate-100 text-slate-500"} />{canWrite && <button onClick={() => { setEditFirm(firm); setFirmModal(true); }} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
<Edit2 size={13} /></button>}{isAdmin && <button onClick={() => deleteFirm(firm.id)} className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-500">
<Trash2 size={13} /></button>}</div></div><div className="text-xs text-slate-500 space-y-1">{firm.contactPerson && <div className="flex items-center gap-1.5">
<Users size={11} /> {firm.contactPerson}</div>}{firm.email && <div className="flex items-center gap-1.5">
<Mail size={11} /> {firm.email}</div>}{firm.phone && <div className="flex items-center gap-1.5">
<Phone size={11} /> {firm.phone}</div>}</div><div className="flex items-center justify-between pt-2 border-t border-slate-50 dark:border-slate-700"><span className="text-xs text-slate-400">{firm._count?.engagements ?? 0} engagement(s)</span><span className="text-xs font-bold text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">View details <ChevronRight size={12} /></span></div></div>))}</div>)}
      {tab === "engagements" && viewMode === "board" && !loading && (<KanbanBoard engagements={filteredEngagements} canWrite={canWrite} isAdmin={isAdmin} advancing={advancing} onAdvance={advanceEngagement} onEdit={(eng) => { setEditEng(eng); setEngModal(true); }} onDelete={deleteEngagement} onFindings={setFindingsEng} onAttachments={(eng) => setAttachmentData({ id: eng.id, type: "AuditEngagement", title: `Engagement: ${eng.title}` })} onCertificate={downloadComplianceCertificate} />)}
      {tab === "engagements" && viewMode === "list" && (<div className="space-y-3">{loading ? Array.from({ length: 4 }).map((_, i) =>
<Skeleton.Card key={i} />) : filteredEngagements.length === 0 ? (<div className="flex flex-col items-center py-20 gap-3 text-slate-400">
<FileText size={40} className="opacity-20" /><p className="text-sm">{engagements.length === 0 ? `No engagements yet.${canWrite ? " Create one to start tracking an audit." : ""}` : "No engagements match the current filters."}</p>{engagements.length === 0 && canWrite && <p className="text-xs text-slate-300 dark:text-slate-600">Press N to create one</p>}</div>) : filteredEngagements.map((eng) => { const overdue = isOverdue(eng);
const days = eng.endDate ? daysLeft(eng.endDate) : null;
const isLast = eng.status === "COMPLETED";
const nextStep = !isLast ? ENGAGEMENT_STEPS[ENGAGEMENT_STEPS.indexOf(eng.status) + 1] : null;
return (<EngagementCard key={eng.id} eng={eng} overdue={overdue} days={days} isLast={isLast} nextStep={nextStep} canWrite={canWrite} isAdmin={isAdmin} advancing={advancing} duplicating={duplicating} onAdvance={advanceEngagement} onDuplicate={duplicateEngagement} onEdit={() => { setEditEng(eng); setEngModal(true); }} onDelete={() => deleteEngagement(eng.id)} onFindings={() => setFindingsEng(eng)} onComments={() => setCommentsEng(eng)} onPrint={() => downloadEngagementPdf(eng)} onAttachments={() => setAttachmentData({ id: eng.id, type: "AuditEngagement", title: `Engagement: ${eng.title}` })} onCertificate={() => downloadComplianceCertificate(eng)} onDetail={() => setDetailEng(eng)} />); })}</div>)}
      {tab === "analytics" && <AnalyticsPanel analytics={analytics} loading={loading} engagements={engagements} firms={firms} />}
      {tab === "readiness" && <ReadinessTab stats={stats} engagements={engagements} firms={firms} loading={loading} />}
      {firmModal && <FirmModal firm={editFirm} onClose={() => setFirmModal(false)} onSaved={load} />}
      {engModal && <EngagementModal engagement={editEng} firms={firms} onClose={() => setEngModal(false)} onSaved={load} />}
      {findingsEng && <FindingsPanel engagement={findingsEng} canWrite={canWrite} onClose={() => setFindingsEng(null)} onAttachments={(f) => { setAttachmentData({ id: f.id, type: "AuditFinding", title: `Finding: ${f.title}` }); }} />}
      {commentsEng && <CommentsPanel engagement={commentsEng} currentUser={user?.username ?? "You"} onClose={() => setCommentsEng(null)} />}
      {detailEng && (<EngagementDetailPanel engagement={detailEng} canWrite={canWrite} onClose={() => setDetailEng(null)} onEdit={() => { setEditEng(detailEng); setEngModal(true); setDetailEng(null); }} onFindings={() => { setFindingsEng(detailEng); setDetailEng(null); }} onComments={() => { setCommentsEng(detailEng); setDetailEng(null); }} onAttachments={() => setAttachmentData({ id: detailEng.id, type: "AuditEngagement", title: `Engagement: ${detailEng.title}` })} onCertificate={() => downloadComplianceCertificate(detailEng)} onPrint={() => downloadEngagementPdf(detailEng)} />)}
      {firmDrawer && (<FirmDrawer firm={firmDrawer} engagements={engagements} canWrite={canWrite} onEdit={() => { setEditFirm(firmDrawer); setFirmModal(true); setFirmDrawer(null); }} onClose={() => setFirmDrawer(null)} onViewEngagements={() => { setTab("engagements"); setRawSearch(firmDrawer.name); setFirmDrawer(null); }} />)}
      {attachmentData && <AuditAttachmentManager attachableId={attachmentData.id} attachableType={attachmentData.type} title={attachmentData.title} onClose={() => setAttachmentData(null)} />}
      {showChecklist && <BestPracticesPanel onClose={() => setShowChecklist(false)} />}
      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}
    </AppPage>
  );
};


// -- Analytics Panel -----------------------------------------------------------
interface MiniBarProps {
  label: string;
  value: number;
  max: number;
  color: string;
}
function MiniBar({ label, value, max, color }: MiniBarProps) { return ( <div className="flex items-center gap-3"> <span className="text-xs text-slate-500 dark:text-slate-400 w-28 shrink-0 truncate">{label}</span> <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden"> <div className={`h-full rounded-full ${color} transition-all duration-500`} style={{ width: max > 0 ? `${(value / max) * 100}%` : '0%' }} /> </div> <span className="text-xs font-bold text-slate-600 dark:text-slate-300 w-6 text-right shrink-0">{value}</span> </div>);}
const SparkLine: React.FC<{ data: { label: string; count: number }[] }> = ({ data }) => { const max = Math.max(...data.map((d, _i) => d.count), 1);
return ( <div className="space-y-1"> <div className="flex items-end gap-1 h-16"> {data.map((d, i) => ( <div key={i} className="flex-1 flex flex-col items-center gap-1"> <div className="w-full bg-[var(--pro-azure-100)] dark:bg-green-900/30 dark:bg-[var(--pro-azure-100)] dark:bg-green-900/40 rounded-t-sm relative overflow-hidden" style={{ height: `${Math.max(4, (d.count / max) * 56)}px` }}> <div className="absolute inset-0 bg-[var(--pro-azure-50)]0 dark:bg-[var(--pro-azure-50)]0 rounded-t-sm" /> </div> </div> ))} </div> <div className="flex gap-1"> {data.map((d, i) => ( <div key={i} className="flex-1 text-center"> <span className="ovds-caption">{d.label}</span> </div> ))} </div> </div> );}
interface AnalyticsPanelProps {
  analytics: Analytics | null;
  loading: boolean;
  engagements: AuditEngagement[];
  firms: AuditFirm[];
}
function AnalyticsPanel({ analytics, loading, engagements, firms }: AnalyticsPanelProps) { if (loading) return <Skeleton.StatsRow count={4} />;
if (!analytics) return ( <div className="ovds-empty text-sm">No analytics data available.</div> );
const statusMax = Math.max(...(Object.values(analytics.byStatus) as number[]), 1);
const typeMax = Math.max(...(Object.values(analytics.byType) as number[]), 1);
const sevMax = Math.max(...(Object.values(analytics.findingsBySeverity) as number[]), 1);
const STATUS_COLORS_BAR: Record<string, string> = { CONSULTATION: 'bg-violet-400', PLANNING: 'bg-teal-400', FIELDWORK: 'bg-amber-400', REPORTING: 'bg-orange-400', FOLLOWUP: 'bg-cyan-400', COMPLETED: 'bg-[var(--pro-azure-light)]' };
const SEV_COLORS_BAR: Record<string, string> = { CRITICAL: 'bg-rose-500', HIGH: 'bg-orange-400', MEDIUM: 'bg-amber-400', LOW: 'bg-slate-300' };
const TYPE_COLORS_BAR: Record<string, string> = { FINANCIAL_STATEMENT: 'bg-teal-400', COMPLIANCE: 'bg-violet-400', RISK_ASSESSMENT: 'bg-orange-400', INTERNAL_CONTROL: 'bg-teal-400', TAX_COMPLIANCE: 'bg-amber-400', OTHER: 'bg-slate-300' };
const budgetPct = analytics.totalBudget > 0 ? Math.min(100, Math.round((analytics.totalActual / analytics.totalBudget) * 100)) : 0;
const overBudget = analytics.totalActual > analytics.totalBudget && analytics.totalBudget > 0; // Top firms by engagement count 
const firmStats = firms.map((f, _i) => ({ name: f.name, count: engagements.filter((e) => e.firmId === f.id).length, completed: engagements.filter((e) => e.firmId === f.id && e.status === 'COMPLETED').length, rating: f.rating ?? 0 })).sort((a, b) => b.count - a.count).slice(0, 5);
return ( <div className="space-y-4"> {/* Top row */} <div className="ovds-grid-layout cols-4"> {/* Engagements by status */} <div className="ovds-widget-card p-5 space-y-3"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">By Status</p> <div className="space-y-2"> {ENGAGEMENT_STEPS.map((s, _i) => ( <MiniBar key={s} label={ENGAGEMENT_LABELS[s]} value={analytics.byStatus[s] ?? 0} max={statusMax} color={STATUS_COLORS_BAR[s]} /> ))} </div> </div> {/* Findings by severity */} <div className="ovds-widget-card p-5 space-y-3"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Findings by Severity</p> <div className="space-y-2"> {(['CRITICAL','HIGH','MEDIUM','LOW'] as const).map((s, _i) => ( <MiniBar key={s} label={s} value={analytics.findingsBySeverity[s] ?? 0} max={sevMax} color={SEV_COLORS_BAR[s]} /> ))} </div> <div className="pt-2 border-t border-slate-50 dark:border-slate-700 space-y-1"> {Object.entries(analytics.findingsByStatus).map(([s, v]) => ( <div key={s} className="flex justify-between text-[10px]"> <span className="text-slate-500">{s.replace('_', ' ')}</span> <span className="font-bold text-slate-600 dark:text-slate-300">{v}</span> </div> ))} </div> </div> {/* Audit types */} <div className="ovds-widget-card p-5 space-y-3"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">By Audit Type</p> <div className="space-y-2"> {Object.entries(analytics.byType).sort((a, b) => b[1] - a[1]).map(([t, v]) => ( <MiniBar key={t} label={AUDIT_TYPE_LABELS[t as AuditType] ?? t} value={v} max={typeMax} color={TYPE_COLORS_BAR[t] ?? 'bg-slate-300'} /> ))} </div> </div> {/* Budget */} <div className="ovds-widget-card p-5 space-y-3"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Budget Overview</p> {analytics.totalBudget > 0 ? ( <> <div className="space-y-1"> <div className="flex justify-between text-xs"> <span className="text-slate-500">Budget</span> <span className="font-bold text-slate-700 dark:text-white">{fmt(analytics.totalBudget)}</span> </div> <div className="flex justify-between text-xs"> <span className="text-slate-500">Actual</span> <span className={`font-bold ${overBudget ? 'text-rose-600' : 'text-[var(--pro-azure)]'}`}> {fmt(analytics.totalActual)} </span> </div> </div> <div className="space-y-1"> <div className="flex justify-between text-[10px] text-slate-400"> <span>Spend rate</span> <span className={overBudget ? 'text-rose-500 font-bold' : ''}>{budgetPct}%</span> </div> <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden"> <div className={`h-full rounded-full transition-all duration-500 ${overBudget ? 'bg-rose-500' : 'bg-[var(--pro-azure-50)]0'}`} style={{ width: `${Math.min(100, budgetPct)}%` }} /> </div> {overBudget && ( <p className="text-[10px] text-rose-500 font-bold"> Over budget by {fmt(analytics.totalActual - analytics.totalBudget)} </p> )} </div> </> ) : ( <p className="text-xs text-slate-400">No budget data recorded yet.</p> )} </div> </div> {/* Monthly trend + firm leaderboard */} <div className="ovds-grid-layout cols-2"> <div className="ovds-widget-card p-5"> <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4"> Engagement Trend (6 months) </p> {analytics.monthlyTrend.every((d) => d.count === 0) ? ( <p className="text-xs text-slate-400 text-center py-6">No engagement data in this period.</p> ) : ( <SparkLine data={analytics.monthlyTrend} /> )} </div> <div className="ovds-widget-card p-5"> <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4"> Top Firms by Engagement </p> {firmStats.length === 0 ? ( <p className="text-xs text-slate-400 text-center py-6">No firms yet.</p> ) : ( <div className="space-y-3"> {firmStats.map((f, i) => ( <div key={f.name} className="flex items-center gap-3"> <span className="text-[10px] font-semibold text-slate-400 w-4 shrink-0">{i + 1}</span> <div className="flex-1 min-w-0"> <div className="flex items-center justify-between"> <span className="text-xs font-bold text-slate-700 dark:text-white truncate">{f.name}</span> <span className="text-[10px] text-slate-400 shrink-0 ml-2">{f.count} eng.</span> </div> <div className="flex items-center gap-2 mt-0.5"> <div className="flex-1 h-1 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden"> <div className="h-full bg-[var(--pro-azure-50)]0 rounded-full" style={{ width: `${f.count > 0 ? (f.completed / f.count) * 100 : 0}%` }} /> </div> <span className="text-[10px] text-[var(--pro-azure)] shrink-0">{f.completed} done</span> </div> </div> {f.rating > 0 && <StarRating value={f.rating} readonly />} </div> ))} </div> )} </div> </div> </div> );}

// -- Engagement Detail Panel ---------------------------------------------------
interface EngagementDetailPanelProps {
  engagement: AuditEngagement;
  canWrite: boolean;
  onClose(): void;
  onEdit(): void;
  onFindings(): void;
  onComments(): void;
  onAttachments(): void;
  onCertificate(): void;
  onPrint(): void;
}
function EngagementDetailPanel({ engagement, canWrite, onClose, onEdit, onFindings, onComments, onAttachments, onCertificate, onPrint }: EngagementDetailPanelProps) { useEscapeKey(onClose);
const overdue = isOverdue(engagement);
const days = engagement.endDate ? daysLeft(engagement.endDate) : null;
const isLast = engagement.status === 'COMPLETED';
return ( <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}> <div className="bg-white dark:bg-slate-800 w-full max-w-md h-full shadow-2xl flex flex-col overflow-y-auto" onClick={(e) => e.stopPropagation()}> <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700"> <div className="flex-1 min-w-0 pr-3"> <h2 className="font-semibold text-slate-800 dark:text-white truncate">{engagement.title}</h2> <div className="flex items-center gap-2 mt-1 flex-wrap">
<Badge label={ENGAGEMENT_LABELS[engagement.status]} className={ENGAGEMENT_COLORS[engagement.status]} /> {engagement.auditType && engagement.auditType !== 'OTHER' && ( <Badge label={AUDIT_TYPE_LABELS[engagement.auditType]} className={AUDIT_TYPE_COLORS[engagement.auditType]} /> )} {overdue && <Badge label="Overdue" className="bg-rose-100 text-rose-700" />} </div> </div> <div className="flex items-center gap-1 shrink-0"> {isLast && ( <button onClick={onCertificate} title="Download Compliance Certificate" className="p-1.5 rounded-lg bg-[var(--pro-azure-50)] dark:bg-green-900/20 text-[var(--pro-azure)] hover:bg-[var(--pro-azure-100)] dark:hover:bg-green-900/40">
<Award size={16} /> </button> )} <button onClick={onPrint} title="Print report" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
<Printer size={16} /> </button> <button onClick={onAttachments} title="Manage attachments" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
<Paperclip size={16} /> </button> <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
<X size={16} /></button> </div> </div> <div className="flex-1 p-5 space-y-5 overflow-y-auto"> {/* Progress */} <ProgressBar status={engagement.status} /> {/* Meta grid */} <div className="grid grid-cols-2 gap-3"> {[ { label: 'Firm', value: engagement.firm?.name, icon: <Building2 size={12} /> }, { label: 'Risk Level', value: engagement.riskLevel, icon: <ShieldAlert size={12} /> }, { label: 'Start', value: engagement.startDate ? fmtDate(engagement.startDate) : '—', icon: <Calendar size={12} /> }, { label: 'End', value: engagement.endDate ? fmtDate(engagement.endDate) : '—', icon: <Calendar size={12} />, highlight: overdue }, ].map(({ label, value, icon, highlight }) => ( <div key={label} className="bg-white dark:bg-slate-700/50 rounded-xl p-3"> <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-1">{icon} {label}</div> <p className={`text-xs font-bold ${highlight ? 'text-rose-600' : 'text-slate-700 dark:text-white'}`}>{value ?? '—'}</p> </div> ))} </div> {/* Days left */} {days !== null && engagement.status !== 'COMPLETED' && ( <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${ days < 0 ? 'bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300' : days <= 7 ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300' : 'bg-white dark:bg-slate-700/50 text-slate-600 dark:text-slate-300' }`}>
<Clock size={13} /> {days < 0 ? `${Math.abs(days)} days overdue` : `${days} days remaining`} </div> )} {/* Budget */} {(engagement.budget || engagement.actualCost) && ( <div className="space-y-2"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Budget</p> <div className="flex justify-between text-xs"> <span className="text-slate-500">Budget</span> <span className="font-bold text-slate-700 dark:text-white">{engagement.budget ? fmt(engagement.budget) : '—'}</span> </div> <div className="flex justify-between text-xs"> <span className="text-slate-500">Actual Cost</span> <span className={`font-bold ${engagement.actualCost && engagement.budget && engagement.actualCost > engagement.budget ? 'text-rose-600' : 'text-[var(--pro-azure)]'}`}> {engagement.actualCost ? fmt(engagement.actualCost) : '—'} </span> </div> </div> )} {/* Scope */} {engagement.scope && ( <div> <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Scope of Work</p> <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{engagement.scope}</p> </div> )} {/* Report summary */} {engagement.reportSummary && ( <div> <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Report Summary</p> <div className="p-3 bg-[var(--pro-azure-50)] dark:bg-green-900/20 rounded-xl text-xs text-[var(--pro-azure-dark)] dark:text-green-300 leading-relaxed"> {engagement.reportSummary} </div> </div> )} {/* Notes */} {engagement.notes && ( <div> <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Notes</p> <p className="ovds-body">{engagement.notes}</p> </div> )} {/* Quick actions */} <div className="space-y-2"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Quick Actions</p> <div className="grid grid-cols-2 gap-2"> <button onClick={onFindings} className="flex items-center justify-center gap-2 p-3 bg-white dark:bg-slate-700/50 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
<AlertTriangle size={13} className="text-amber-500" /> Findings ({engagement._count?.findings ?? 0}) </button> <button onClick={onComments} className="flex items-center justify-center gap-2 p-3 bg-white dark:bg-slate-700/50 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
<MessageSquare size={13} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" /> Comments ({engagement._count?.comments ?? 0}) </button> </div> </div> </div> {canWrite && ( <div className="p-5 border-t border-slate-100 dark:border-slate-700"> <button onClick={onEdit} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-[var(--pro-azure)] text-white hover:bg-[var(--pro-azure-dark)]">
<Edit2 size={14} /> Edit Engagement </button> </div> )} </div> </div> );}

// -- Shortcuts Modal ------------------------------------------------------------
interface ShortcutsModalProps { onClose: () => void };
function ShortcutsModal({ onClose }: ShortcutsModalProps) {
  useEscapeKey(onClose);
return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-slate-800 dark:text-white">Keyboard Shortcuts</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"><X size={16} /></button>
        </div>
        <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
          <div className="flex justify-between"><span>New Engagement</span><kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded text-xs font-mono">N</kbd></div>
          <div className="flex justify-between"><span>New Firm</span><kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded text-xs font-mono">F</kbd></div>
          <div className="flex justify-between"><span>Toggle View</span><kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded text-xs font-mono">V</kbd></div>
          <div className="flex justify-between"><span>Close</span><kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded text-xs font-mono">Esc</kbd></div>
        </div>
      </div>
    </div>
  );
}

// -- Engagement Card (extracted for clarity) ------------------------------------
interface EngagementCardProps {
  eng: AuditEngagement;
  overdue: boolean;
  days: number | null;
  isLast: boolean;
  nextStep: EngagementStatus | null;
  canWrite: boolean;
  isAdmin: boolean;
  advancing: string | null;
  duplicating: string | null;
  onAdvance(id: string): void;
  onEdit(eng: AuditEngagement): void;
  onDelete(id: string): void;
  onFindings(eng: AuditEngagement): void;
  onComments(eng: AuditEngagement): void;
  onAttachments(eng: AuditEngagement): void;
  onCertificate(eng: AuditEngagement): void;
  onPrint(eng: AuditEngagement): void;
  onDetail(eng: AuditEngagement): void;
  onDuplicate(id: string): void;
}
function EngagementCard({
  eng, overdue, days, isLast, nextStep, canWrite, isAdmin,
  advancing, duplicating, onAdvance, onEdit, onDelete,
  onFindings, onComments, onAttachments, onCertificate, onPrint, onDetail, onDuplicate,
}: EngagementCardProps) {
  const [expanded, setExpanded] = useState(false);
const daysLabel = days === null ? null : days < 0 ? `${Math.abs(days)}d overdue` : `${days}d left`;
const daysColor = days !== null && days < 0 ? 'text-rose-500 font-bold' : 'text-slate-400';
return (
    <div className={`bg-white dark:bg-slate-800 border rounded-xl p-4 shadow-sm hover:shadow-md transition-all ${overdue ? 'border-rose-200 dark:border-rose-900/40' : 'border-slate-100 dark:border-slate-700'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <Badge label={ENGAGEMENT_LABELS[eng.status]} className={ENGAGEMENT_COLORS[eng.status]} />
            {eng.auditType && (
              <Badge
                label={AUDIT_TYPE_LABELS[eng.auditType as AuditType] ?? eng.auditType} className={AUDIT_TYPE_COLORS[eng.auditType as AuditType] ?? 'bg-slate-100 text-slate-600'} />
            )}
            {eng.riskLevel && (
              <Badge
                label={eng.riskLevel} className={RISK_COLORS[eng.riskLevel as RiskLevel] ?? 'bg-slate-100 text-slate-600'} />
            )}
            {overdue && <Badge label="Overdue" className="bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300" />}
          </div>
          <p className="font-semibold text-slate-800 dark:text-white text-sm leading-tight">{eng.title}</p>
          {eng.firm && (
            <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
              <Building2 size={10} /> {eng.firm.name}
            </p>
          )}
          <ProgressBar status={eng.status} compact />
          <div className="flex items-center gap-3 mt-2 text-[10px] text-slate-400 flex-wrap">
            {eng.startDate && <span>{fmtDate(eng.startDate)}</span>}
            {eng.endDate && <span>→ {fmtDate(eng.endDate)}</span>}
            {daysLabel && <span className={daysColor}>{daysLabel}</span>}
            {(eng._count?.findings ?? 0) > 0 && (
              <span className="flex items-center gap-1">
                <AlertTriangle size={9} /> {eng._count!.findings} finding(s)
              </span>
            )}
            {(eng._count?.comments ?? 0) > 0 && (
              <span className="flex items-center gap-1">
                <MessageSquare size={9} /> {eng._count!.comments} comment(s)
              </span>
            )}
            {eng.budget && (
              <span className="flex items-center gap-1">
                <DollarSign size={9} /> Budget: {fmt(eng.budget)}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-1.5 shrink-0 items-end">
          <div className="flex gap-1 flex-wrap justify-end">
            <button onClick={() => onAttachments(eng)} title="Manage attachments" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
              <Paperclip size={13} />
            </button>
            <button onClick={() => onDetail(eng)} title="View details" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
              <ExternalLink size={13} />
            </button>
            <button onClick={() => onFindings(eng)} className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300">
              Findings
            </button>
            <button onClick={() => onComments(eng)} title="Communication log" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] relative">
              <MessageSquare size={13} />
              {(eng._count?.comments ?? 0) > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-[var(--pro-azure-50)]0 rounded-full text-[8px] text-white flex items-center justify-center font-semibold">
                  {eng._count!.comments > 9 ? '9+' : eng._count!.comments}
                </span>
              )}
            </button>
            {isLast && (
              <>
                <button onClick={() => onCertificate(eng)} title="Compliance Certificate"
                  className="p-1.5 rounded-lg bg-[var(--pro-azure-50)] dark:bg-green-900/20 text-[var(--pro-azure)] hover:bg-[var(--pro-azure-100)] dark:hover:bg-green-900/40">
                  <Award size={13} />
                </button>
                <button onClick={() => onPrint(eng)} title="Print report"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
                  <Printer size={13} />
                </button>
              </>
            )}
            {canWrite && (
              <>
                <button onClick={() => onEdit(eng)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
                  <Edit2 size={13} />
                </button>
                <button onClick={() => onDuplicate(eng.id)} disabled={duplicating === eng.id}
                  title="Duplicate engagement"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] disabled:opacity-50">
                  <Copy size={13} />
                </button>
              </>
            )}
            {isAdmin && (
              <button onClick={() => onDelete(eng.id)} className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-500">
                <Trash2 size={13} />
              </button>
            )}
          </div>
          {canWrite && !isLast && nextStep && (
            <button onClick={() => onAdvance(eng.id)} disabled={advancing === eng.id} className="flex items-center gap-1 text-[10px] font-bold text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] hover:underline disabled:opacity-50">
              {advancing === eng.id ? 'Advancing...' : <><Zap size={10} /> Advance to {ENGAGEMENT_LABELS[nextStep]}</>}
            </button>
          )}
        </div>
      </div>
      {eng.budget && eng.actualCost && (
        <div className="mt-3 flex items-center gap-3 p-2.5 bg-white dark:bg-slate-700/50 rounded-xl">
          <DollarSign size={12} className="text-slate-400 shrink-0" />
          <div className="flex-1">
            <div className="flex justify-between text-[10px] text-slate-500 mb-1">
              <span>Budget vs Actual</span>
              <span className={eng.actualCost > eng.budget ? 'text-rose-500 font-bold' : 'text-[var(--pro-azure)] font-bold'}>
                {fmt(eng.actualCost)} / {fmt(eng.budget)}
              </span>
            </div>
            <div className="h-1 bg-slate-200 dark:bg-slate-600 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${eng.actualCost > eng.budget ? 'bg-rose-500' : 'bg-[var(--pro-azure-50)]0'}`} style={{ width: `${Math.min(100, (eng.actualCost / eng.budget) * 100)}%` }} />
            </div>
          </div>
        </div>
      )}
      {(eng.notes || eng.reportSummary) && (
        <div className="mt-3">
          <button onClick={() => setExpanded(v => !v)} className="flex items-center gap-1 text-[10px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
            {expanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            {expanded ? 'Hide details' : 'Show details'}
          </button>
          {expanded && (
            <div className="mt-2 space-y-2">
              {eng.notes && (
                <div className="p-3 bg-white dark:bg-slate-700/50 rounded-xl text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-bold text-slate-500 dark:text-slate-400">Notes: </span>{eng.notes}
                </div>
              )}
              {eng.reportSummary && (
                <div className="p-3 bg-[var(--pro-azure-50)] dark:bg-green-900/20 rounded-xl text-xs text-[var(--pro-azure-dark)] dark:text-green-300 flex items-start gap-2">
                  <FileText size={12} className="shrink-0 mt-0.5" />
                  <span><span className="font-bold">Report: </span>{eng.reportSummary}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );}
// Entitlement gate wrapper
const AuditOutsourcingGated: React.FC = () => (
  <EntitlementGate featureKey="feature:audit-outsourcing">
    <AuditOutsourcing />
  </EntitlementGate>
);

export default AuditOutsourcingGated;
















