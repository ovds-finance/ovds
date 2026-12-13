import { advancedAccessApi, sodRulesApi, auditEventCatalogApi, permissionsApi, type RolePermissionOverrideDTO } from '@ovds/features/settings';
import { permissionCatalog } from '@ovds/shared';
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle, AlertTriangle, ArrowRight, BarChart3, BookOpen,
  Check, CheckCircle2, ChevronDown,
  ChevronRight, FileText, Info, Kanban,
  Lock, Route, Search, Shield,
  ShieldCheck, Star, TrendingUp,
  User, Users, X, Zap, BarChart2, Grid3x3,
  GitCompare, Activity, Layers, AlertOctagon, Fingerprint,
  Scale, Gauge, Play, Clock,
  CheckSquare, XSquare, HelpCircle, Crosshair, FlaskConical,
  Download, Copy, CheckCheck, Keyboard, History, Bell,
  Lightbulb, Package, RefreshCw,
  Plus, Edit, Trash2, ToggleLeft, ToggleRight, Save,
  Building2, SortAsc, SortDesc, Trash,
} from "lucide-react";
import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";

import { usePageTitle } from "../hooks/usePageTitle";
import { useRbac } from "../hooks/useRbac";
import { orpc } from "../lib/orpc";
import {
  rbac, ROLE_METADATA, ROLE_HIERARCHY, ROLE_GROUPS,
  ROUTE_PERMISSIONS, RESOURCE_DOMAINS_FLAT, PERMISSION_GROUPS, SENSITIVE_ROUTES,
  type AppRole, type Permission,
} from "../rbac";
import { useAuth } from "../rbac/AuthContext";
import api from "../services/api";
import { fmtDateTime } from "../utils/fmt";


// -- Derived constants used throughout the page --------------------------------
// ROUTE_PERMISSIONS is the alias for ROUTE_POLICY in this codebase
const ROUTE_POLICY = ROUTE_PERMISSIONS;

// Build ROLE_PERMISSIONS from rbac.permissionsFor for each role
const ROLE_PERMISSIONS: Record<AppRole, Permission[]> = Object.fromEntries(
  (Object.keys(ROLE_HIERARCHY) as AppRole[]).map(role => [role, rbac.permissionsFor(role)])
) as Record<AppRole, Permission[]>;

// -----------------------------------------------------------------------------
// Types & Constants
// -----------------------------------------------------------------------------

type ViewMode =
  | 'by-role' | 'matrix' | 'diff' | 'groups' | 'coverage'
  | 'routes' | 'ifrs' | 'ovds' | 'risk' | 'sod' | 'simulate' | 'audit' | 'policy' | 'smart-rules' | 'app-access'
  | 'overrides'
  | 'custom-roles' | 'permissions' | 'security-policy';

const ALL_ROLES = Object.keys(ROLE_HIERARCHY) as AppRole[];

const ROLE_TEMPLATES: { label: string; role: AppRole; icon: string }[] = [
  { label: 'Accounting / Accountant', role: 'ACCOUNTING', icon: 'ACCOUNTING' },
  { label: 'Manager', role: 'ADMIN', icon: 'ADMIN' },
  { label: 'Employee', role: 'EMPLOYEE', icon: 'EMPLOYEE' },
  { label: 'Customer / Client', role: 'CLIENT', icon: 'CLIENT' },
];

const allPerms: { name: string; id: string }[] = Object.values(PERMISSION_GROUPS).flatMap(g => g.permissions.map(p => ({ name: p, id: p })));

function applyTemplate(templateRole: AppRole): Set<string> {
  const permNames = ROLE_PERMISSIONS[templateRole] ?? [];
  const nameToId = new Map<string, string>();
  for (const p of allPerms) nameToId.set(p.name, p.id);
  return new Set(permNames.map(p => p).filter(n => nameToId.has(n)).map(n => nameToId.get(n)!));
}

const CRITICAL_PERMISSIONS_FALLBACK: Permission[] = [
  'vat:file', 'companies:delete', 'role_permissions:write',
  'system:deploy', 'banking:kyc:approve', 'banking:aml:flag',
  'payroll:admin', 'ovds:delete', 'audit_logs:write',
  'banking:loan_application:submit', 'external_audit:certify',
  'period_close:write', 'ifrs10:consolidation:approve',
];

function calcRiskScore(role: AppRole): number {
  if (role === 'SPURADMIN' || role === 'SUPERADMIN') return 100;
  const perms = new Set(rbac.permissionsFor(role));
  const criticalHits = CRITICAL_PERMISSIONS_FALLBACK.filter(p => perms.has(p)).length;
  const adminPerms = rbac.permissionsFor(role).filter(p =>
    p.includes(':delete') || p.includes(':approve') || p.includes(':admin') ||
    p.includes(':deploy') || p.includes(':certify')
  ).length;
  const writePerms = rbac.permissionsFor(role).filter(p =>
    p.includes(':write') || p.includes(':generate') || p.includes(':file') || p.includes(':calculate')
  ).length;
  const score = Math.min(100, Math.round((criticalHits * 8 + adminPerms * 3 + writePerms * 1.5) / 1.2));
  return score;
}

function riskColor(score: number): string {
  if (score >= 61) return 'text-rose-400';
  if (score >= 31) return 'text-amber-400';
  return 'text-[var(--pro-azure-light)]';
}

function riskBg(score: number): string {
  if (score >= 61) return 'bg-rose-500/10 border-rose-500/30';
  if (score >= 31) return 'bg-amber-500/10 border-amber-500/30';
  return 'bg-[var(--pro-azure-50)]0/10 border-slate-200';
}

function riskLabel(score: number): string {
  if (score >= 61) return 'High Risk';
  if (score >= 31) return 'Medium Risk';
  return 'Low Risk';
}

function permRiskColor(perm: Permission): string {
  if (perm.includes(':delete') || perm.includes(':approve') || perm.includes(':admin') ||
      perm.includes(':deploy') || perm.includes(':certify') || perm.includes(':flag')) {
    return 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
  }
  if (perm.includes(':write') || perm.includes(':generate') || perm.includes(':file') ||
      perm.includes(':calculate') || perm.includes(':submit')) {
    return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }
  return 'bg-[var(--pro-azure-50)]0/10 text-[var(--pro-azure)] dark:text-green-300 border border-[var(--pro-azure)]/20';
}

function isSensitivePerm(perm: Permission): boolean {
  return CRITICAL_PERMISSIONS_FALLBACK.includes(perm);
}

interface SodRule {
  id: string;
  name: string;
  risk: 'critical' | 'high' | 'medium' | 'low';
  perm1: Permission;
  perm2: Permission;
  description: string;
}

const SOD_RULES_FALLBACK: SodRule[] = [
  { id: 'SOD-001', name: 'Payroll Preparer vs Approver', risk: 'critical',
    perm1: 'payroll:generate', perm2: 'payroll:approve',
    description: 'Same role should not generate AND approve payroll' },
  { id: 'SOD-002', name: 'Invoice Creator vs Approver', risk: 'high',
    perm1: 'invoices:write', perm2: 'ovds:approve',
    description: 'Same role should not create invoices AND approve payments' },
  { id: 'SOD-003', name: 'VAT Filer vs VAT Auditor', risk: 'high',
    perm1: 'vat:file', perm2: 'audit_logs:write',
    description: 'Tax filing and audit annotation should be separate' },
  { id: 'SOD-004', name: 'User Admin vs Audit Log', risk: 'critical',
    perm1: 'users:delete', perm2: 'audit_logs:write',
    description: 'User deletion and audit log write creates cover-up risk' },
  { id: 'SOD-005', name: 'Fund Transfer vs Approval', risk: 'critical',
    perm1: 'fund_transfers:write', perm2: 'fund_transfers:approve',
    description: 'Initiating and approving fund transfers must be separate' },
  { id: 'SOD-006', name: 'KYC Entry vs KYC Approval', risk: 'high',
    perm1: 'banking:kyc:write', perm2: 'banking:kyc:approve',
    description: 'KYC data entry and approval must be separate (AML compliance)' },
  { id: 'SOD-007', name: 'Loan Application vs Disbursement', risk: 'critical',
    perm1: 'banking:loan_application:write', perm2: 'business_loans:approve',
    description: 'Loan application and disbursement approval must be separate' },
  { id: 'SOD-008', name: 'Period Close vs Financial Reporting', risk: 'medium',
    perm1: 'period_close:write', perm2: 'reports:financial:full',
    description: 'Period close authority with full report access needs oversight' },
];

function _sodRiskColor(risk: SodRule['risk']): string {
  if (risk === 'critical') return 'text-rose-400 bg-rose-500/10 border-rose-500/30';
  if (risk === 'high') return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
  return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
}

function sodRiskBadge(risk: SodRule['risk']): string {
  if (risk === 'critical') return 'bg-rose-500/20 text-rose-300 border border-rose-500/40';
  if (risk === 'high') return 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
  return 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40';
}

// -----------------------------------------------------------------------------
// CSV Export utility
// -----------------------------------------------------------------------------

function exportCSV(filename: string, rows: string[][]) {
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// -----------------------------------------------------------------------------
// SoD Remediation suggestions
// -----------------------------------------------------------------------------

const SOD_REMEDIATION_FALLBACK: Record<string, string[]> = {
  'SOD-001': [
    'Split payroll generation (HR role) from payroll approval (ovds role)',
    'Require a second approver from a different role group for payroll runs',
    'Implement a 4-eyes principle: HR generates, ovds approves, AUDITOR reviews',
  ],
  'SOD-002': [
    'Restrict invoice creation to ACCOUNTING; approval to ovds only',
    'Add a workflow step requiring ovds sign-off before payment release',
    'Use purchase order matching to auto-validate invoices below threshold',
  ],
  'SOD-003': [
    'Assign VAT filing exclusively to ovds; audit annotation to AUDITOR',
    'Implement read-only VAT access for AUDITOR with separate annotation rights',
    'Require AUDITOR review of all VAT filings before submission',
  ],
  'SOD-004': [
    'Restrict user deletion to SPURADMIN/SUPERADMIN only',
    'Require dual approval for user deletion: ADMIN initiates, SPURADMIN confirms',
    'Implement soft-delete with mandatory audit log entry before hard delete',
  ],
  'SOD-005': [
    'Separate fund transfer initiation (ACCOUNTING) from approval (ovds)',
    'Implement dual-control: two ovds users must approve transfers above threshold',
    'Add a cooling-off period for large transfers with automated AUDITOR notification',
  ],
  'SOD-006': [
    'Assign KYC data entry to BANK_LIAISON; approval authority to ovds only',
    'Require independent KYC review by a compliance officer before approval',
    'Implement automated AML screening before KYC approval is permitted',
  ],
  'SOD-007': [
    'Restrict loan application submission to BANK_LIAISON; disbursement approval to ovds',
    'Require credit committee approval (multi-role) for loans above threshold',
    'Implement a mandatory waiting period between application and disbursement',
  ],
  'SOD-008': [
    'Restrict period close to ovds; full report access to AUDITOR for review',
    'Require AUDITOR sign-off on financial reports before period can be closed',
    'Implement a pre-close checklist requiring AUDITOR confirmation',
  ],
};

// -----------------------------------------------------------------------------
// Audit Intelligence data
// -----------------------------------------------------------------------------

interface AuditEvent {
  permission: Permission;
  event: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  regulation: string;
  retentionYears: number;
}

const AUDIT_EVENTS_FALLBACK: AuditEvent[] = [
  { permission: 'users:delete',              event: 'User account permanently deleted',         severity: 'critical', regulation: 'ISO 27001 A.9.2.6',    retentionYears: 7 },
  { permission: 'users:write',               event: 'User account created or modified',         severity: 'high',     regulation: 'ISO 27001 A.9.2.2',    retentionYears: 5 },
  { permission: 'role_permissions:write',    event: 'Role permission set modified',             severity: 'critical', regulation: 'ISO 27001 A.9.2.3',    retentionYears: 7 },
  { permission: 'payroll:approve',           event: 'Payroll run approved for disbursement',    severity: 'critical', regulation: 'IAS 19 / ETH Labour',   retentionYears: 10 },
  { permission: 'payroll:generate',          event: 'Payroll run generated',                    severity: 'high',     regulation: 'IAS 19',                retentionYears: 10 },
  { permission: 'fund_transfers:approve',    event: 'Fund transfer approved',                   severity: 'critical', regulation: 'NBE AML Directive',     retentionYears: 10 },
  { permission: 'fund_transfers:write',      event: 'Fund transfer initiated',                  severity: 'high',     regulation: 'NBE AML Directive',     retentionYears: 10 },
  { permission: 'vat:file',                  event: 'VAT return filed with ERCA',               severity: 'critical', regulation: 'VAT Proc. 1341/2024',   retentionYears: 10 },
  { permission: 'vat:delete',               event: 'VAT record deleted',                       severity: 'high',     regulation: 'VAT Proc. 1341/2024',   retentionYears: 10 },
  { permission: 'bit:file',                 event: 'Business income tax return filed',          severity: 'critical', regulation: 'Income Tax 979/2016',   retentionYears: 10 },
  { permission: 'companies:delete',          event: 'Company entity deleted',                   severity: 'critical', regulation: 'Commercial Code 2021',  retentionYears: 10 },
  { permission: 'audit_logs:write',          event: 'Audit log entry annotated',                severity: 'high',     regulation: 'ISO 27001 A.12.4.1',   retentionYears: 7 },
  { permission: 'period_close:write',        event: 'Accounting period closed/locked',          severity: 'critical', regulation: 'IAS 1 / IFRS 18',       retentionYears: 10 },
  { permission: 'banking:kyc:approve',       event: 'KYC verification approved',                severity: 'critical', regulation: 'NBE KYC Directive',     retentionYears: 10 },
  { permission: 'banking:aml:flag',          event: 'AML suspicious activity flagged',          severity: 'critical', regulation: 'FATF / NBE AML',        retentionYears: 10 },
  { permission: 'banking:loan_application:submit', event: 'Loan application submitted to bank', severity: 'high',   regulation: 'NBE Credit Directive',  retentionYears: 7 },
  { permission: 'external_audit:certify',    event: 'Financial statements certified',           severity: 'critical', regulation: 'IFRS / Commercial Code', retentionYears: 10 },
  { permission: 'ifrs10:consolidation:approve', event: 'Consolidated statements approved',     severity: 'critical', regulation: 'IFRS 10',               retentionYears: 10 },
  { permission: 'ovds:delete',            event: 'Financial record permanently deleted',     severity: 'critical', regulation: 'IAS 1 / Commercial Code',retentionYears: 10 },
  { permission: 'ovds:approve',           event: 'Financial transaction approved',           severity: 'high',     regulation: 'IAS 1',                 retentionYears: 7 },
  { permission: 'invoices:delete',           event: 'Invoice permanently deleted',              severity: 'high',     regulation: 'VAT Proc. 1341/2024',   retentionYears: 7 },
  { permission: 'system:deploy',             event: 'System deployment executed',               severity: 'critical', regulation: 'ISO 27001 A.12.5.1',   retentionYears: 5 },
  { permission: 'system:config',             event: 'System configuration changed',             severity: 'high',     regulation: 'ISO 27001 A.12.5.1',   retentionYears: 5 },
  { permission: 'settings:write',            event: 'Application settings modified',            severity: 'medium',   regulation: 'ISO 27001 A.12.1.2',   retentionYears: 3 },
  { permission: 'payroll:admin',             event: 'Payroll administration action performed',  severity: 'critical', regulation: 'IAS 19 / ETH Labour',   retentionYears: 10 },
];

// -----------------------------------------------------------------------------
// Shared dynamic RBAC data hook
// Fetches SoD rules, audit event catalog, and critical permissions from the API.
// Falls back to static constants when the API is unavailable.
// -----------------------------------------------------------------------------


// ─── Extracted sub-components ────────────────────────────────────────────────
import { useRbacStaticData } from '../features/settings/rbac/rbac-data';
import { RoleBadge, RiskBadge, MfaBadge, PermChip } from '../features/settings/rbac/rbac-badges';
import { ByRoleView, MatrixView, DiffView, GroupView, CoverageView, RoutesView } from '../features/settings/rbac/rbac-role-views';
import { PolicyView, AppAccessView, OverridesView, TABS, useCompanyId, ShortcutsModal } from '../features/settings/rbac/rbac-policy-views';
import { IFRSView, OvdsView, SmartRulesView, RiskView, SodView, SimulateView, AuditView, PermissionLookupModal } from '../features/settings/rbac/rbac-compliance-views';
import { SecurityPolicyPanel, PolicySimulatePanel, PolicyHistoryPanel, AllCompaniesPanel } from '../features/settings/rbac/rbac-policy-panels';
import { AbacBadge, RoleHierarchyPanel, PolicyRoleCheckPanel } from '../features/settings/rbac/rbac-hierarchy-panels';
import { PermissionsCrudView, CustomRolesCrudView } from '../features/settings/rbac/rbac-crud-views';


export default function RolePermissions() {
  usePageTitle('Role Permissions');
  const { t: t } = useTranslation();
  const { role: currentUserRole } = useRbac();
  const companyId = useCompanyId();
  const [activeTab, setActiveTab] = useState<ViewMode>('by-role');
  const [showLookup, setShowLookup] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [copied, setCopied] = useState(false);

  // -- Dynamic RBAC data (SoD rules, audit events, critical permissions) ---
  const { sodRules, sodRemediation, auditEvents, criticalPermissions } = useRbacStaticData(companyId);

  const activeTabConfig = TABS.find(t => t.id === activeTab)!;

  // -- Keyboard shortcuts --------------------------------------------------
  useEffect(() => {
    const TAB_KEYS: ViewMode[] = [
      'by-role','matrix','diff','groups','coverage',
      'routes','ifrs','ovds','risk','sod','simulate','audit','policy','smart-rules','app-access','overrides','custom-roles','permissions','security-policy',
    ];
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') { setShowLookup(false); setShowShortcuts(false); return; }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setShowLookup(true); return; }
      if (e.key === '?') { setShowShortcuts(v => !v); return; }
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < TAB_KEYS.length) setActiveTab(TAB_KEYS[idx]);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // -- Quick stats ---------------------------------------------------------
  const totalRoles = ALL_ROLES.length;
  const totalPerms = useMemo(() => Object.values(ROLE_PERMISSIONS).reduce((acc, perms) => {
    perms.forEach(p => acc.add(p));
    return acc;
  }, new Set<Permission>()).size, []);

  const sodConflicts = useMemo(() => sodRules.filter(rule =>
    ALL_ROLES.some(role => rbac.can(role, rule.perm1) && rbac.can(role, rule.perm2))
  ).length, [sodRules]);

  const highRiskRoles = useMemo(() =>
    ALL_ROLES.filter(r => calcRiskScore(r) >= 61).length, []);

  // -- Overall compliance score (0-100, higher = better) ------------------
  const complianceScore = useMemo(() => {
    const sodPenalty = sodConflicts * 8;
    const highRiskPenalty = highRiskRoles * 4;
    const score = Math.max(0, 100 - sodPenalty - highRiskPenalty);
    return score;
  }, [sodConflicts, highRiskRoles]);

  const complianceColor = complianceScore >= 80 ? 'text-[var(--pro-azure-light)]' : complianceScore >= 50 ? 'text-amber-400' : 'text-rose-400';
  const _complianceBorder = complianceScore >= 80 ? 'bg-[var(--pro-azure-50)]0/5 border-[var(--pro-azure)]/20' : complianceScore >= 50 ? 'bg-amber-500/5 border-amber-500/20' : 'bg-rose-500/5 border-rose-500/20';

  const handleCopyStats = useCallback(() => {
    const lines = [
      `RBAC System Summary — ${new Date().toLocaleDateString()}`,
      `Roles: ${totalRoles}`,
      `Unique Permissions: ${totalPerms}`,
      `SoD Conflicts: ${sodConflicts}`,
      `High-Risk Roles: ${highRiskRoles}`,
      `Compliance Score: ${complianceScore}/100`,
    ];
    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [totalRoles, totalPerms, sodConflicts, highRiskRoles, complianceScore]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-6 space-y-4">

        {/* -- Page Header ----------------------------------------------- */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-5 shadow-sm">
          {/* Subtle left accent stripe */}
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--pro-azure-50)]0 rounded-l-2xl" />

          <div className="relative pl-4 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4 min-w-0">
              <div className="p-2.5 bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10 rounded-xl border border-[var(--pro-azure-100)] dark:border-[var(--pro-azure)]/20 shrink-0">
                <Shield className="w-6 h-6 text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-none">Role & Permissions</h1>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[var(--pro-azure-100)] dark:bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure-dark)] dark:text-green-300 border border-[var(--pro-azure-100)] dark:border-[var(--pro-azure)]/30 uppercase tracking-wider shrink-0">RBAC v2</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Deny-by-default · explicit grant model · {totalRoles} roles · {totalPerms} unique permissions
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {/* Current user role */}
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
                <User className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span className="text-xs text-slate-500 dark:text-slate-400">You:</span>
                <span className={`text-xs font-semibold px-1.5 py-0.5 rounded border ${ROLE_METADATA[currentUserRole]?.color?.badge ?? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600'}`}>
                  {ROLE_METADATA[currentUserRole]?.label ?? currentUserRole}
                </span>
              </div>

              {/* Search lookup */}
              <button
                onClick={() => setShowLookup(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure)] hover:bg-[var(--pro-azure-dark)] text-white text-xs font-medium rounded-lg transition-colors shadow-sm"
              >
                <Search className="w-3.5 h-3.5" />
                Permission Lookup
                <kbd className="ml-0.5 text-[9px] font-mono bg-white/20 px-1 py-0.5 rounded">/</kbd>
              </button>

              {/* Keyboard shortcuts */}
              <button
                onClick={() => setShowShortcuts(v => !v)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                title="Keyboard shortcuts (?)"
              >
                <Keyboard className="w-3.5 h-3.5" />
                <kbd className="text-[9px] font-mono bg-slate-200 dark:bg-slate-700 px-1 py-0.5 rounded">?</kbd>
              </button>

              {/* Copy stats */}
              <button
                onClick={handleCopyStats}
                title="Copy system summary"
                className="p-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-500 dark:text-slate-400 hover:text-[var(--pro-azure)] dark:hover:text-[var(--pro-azure-light)] hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                {copied ? <CheckCheck className="w-4 h-4 text-[var(--pro-azure)]" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* -- Stats bar ------------------------------------------------- */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* Roles */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3.5 flex items-center gap-3 shadow-sm hover:border-[var(--pro-azure-light)] dark:hover:border-[var(--pro-azure)]/40 transition-colors group">
            <div className="p-2 bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10 rounded-lg group-hover:bg-[var(--pro-azure-100)] dark:group-hover:bg-[var(--pro-azure-dark)]/20 transition-colors">
              <Users className="w-4 h-4 text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
            </div>
            <div>
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100 leading-none tabular-nums">{totalRoles}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">Roles defined</div>
            </div>
          </div>

          {/* Permissions */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3.5 flex items-center gap-3 shadow-sm hover:border-[var(--pro-azure-light)] dark:hover:border-[var(--pro-azure)]/40 transition-colors group">
            <div className="p-2 bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10 rounded-lg group-hover:bg-[var(--pro-azure-100)] dark:group-hover:bg-[var(--pro-azure-dark)]/20 transition-colors">
              <Lock className="w-4 h-4 text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
            </div>
            <div>
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100 leading-none tabular-nums">{totalPerms}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">Unique permissions</div>
            </div>
          </div>

          {/* SoD Conflicts */}
          <button
            onClick={() => setActiveTab('sod')}
            className={`rounded-xl px-4 py-3.5 flex items-center gap-3 border shadow-sm transition-all text-left hover:scale-[1.01] active:scale-100 ${
              sodConflicts > 0
                ? 'bg-rose-50 dark:bg-rose-500/5 border-rose-200 dark:border-rose-500/30 hover:border-rose-300 dark:hover:border-rose-500/50'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-[var(--pro-azure-light)] dark:hover:border-[var(--pro-azure)]/40'
            }`}
          >
            <div className={`p-2 rounded-lg ${sodConflicts > 0 ? 'bg-rose-100 dark:bg-rose-500/10' : 'bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10'}`}>
              <Scale className={`w-4 h-4 ${sodConflicts > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]'}`} />
            </div>
            <div>
              <div className={`text-xl font-bold leading-none tabular-nums ${sodConflicts > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-900 dark:text-slate-100'}`}>{sodConflicts}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">SoD conflicts</div>
            </div>
          </button>

          {/* High-Risk Roles */}
          <button
            onClick={() => setActiveTab('risk')}
            className={`rounded-xl px-4 py-3.5 flex items-center gap-3 border shadow-sm transition-all text-left hover:scale-[1.01] active:scale-100 ${
              highRiskRoles > 0
                ? 'bg-amber-50 dark:bg-amber-500/5 border-amber-200 dark:border-amber-500/30 hover:border-amber-300 dark:hover:border-amber-500/50'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-[var(--pro-azure-light)] dark:hover:border-[var(--pro-azure)]/40'
            }`}
          >
            <div className={`p-2 rounded-lg ${highRiskRoles > 0 ? 'bg-amber-100 dark:bg-amber-500/10' : 'bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10'}`}>
              <Gauge className={`w-4 h-4 ${highRiskRoles > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]'}`} />
            </div>
            <div>
              <div className={`text-xl font-bold leading-none tabular-nums ${highRiskRoles > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-slate-900 dark:text-slate-100'}`}>{highRiskRoles}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">High-risk roles</div>
            </div>
          </button>

          {/* Compliance Score */}
          <div className={`rounded-xl px-4 py-3.5 flex items-center gap-3 border shadow-sm transition-colors ${
            complianceScore >= 80
              ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              : complianceScore >= 50
              ? 'bg-amber-50 dark:bg-amber-500/5 border-amber-200 dark:border-amber-500/30'
              : 'bg-rose-50 dark:bg-rose-500/5 border-rose-200 dark:border-rose-500/30'
          }`}>
            {/* Mini circular progress */}
            <div className="relative w-10 h-10 shrink-0">
              <svg viewBox="0 0 36 36" className="w-10 h-10 -rotate-90">
                <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" strokeWidth="3" className="text-slate-200 dark:text-slate-700" />
                <circle cx="18" cy="18" r="14" fill="none" strokeWidth="3"
                  strokeDasharray={`${(complianceScore / 100) * 88} 88`}
                  strokeLinecap="round"
                  className={complianceScore >= 80 ? 'text-[var(--pro-azure)]' : complianceScore >= 50 ? 'text-amber-500' : 'text-rose-500'}
                  stroke="currentColor"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className={`text-[9px] font-bold ${complianceColor}`}>{complianceScore}</span>
              </div>
            </div>
            <div>
              <div className={`text-xl font-bold leading-none tabular-nums ${complianceColor}`}>
                {complianceScore}<span className="text-xs font-normal text-slate-400 dark:text-slate-500">/100</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                {complianceScore >= 80 ? 'Compliant' : complianceScore >= 50 ? 'Needs review' : 'At risk'}
              </div>
            </div>
          </div>
        </div>

        {/* -- Tab container ---------------------------------------------- */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">

          {/* Tab bar */}
          <div className="flex overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80" style={{ scrollbarWidth: 'none' }}>
            {TABS.map((tab, idx) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`group relative flex items-center gap-1.5 px-3.5 py-3 text-xs font-medium whitespace-nowrap transition-all border-b-2 focus:outline-none ${
                  activeTab === tab.id
                    ? 'border-[var(--pro-azure)] text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)] bg-white dark:bg-slate-900'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800/60'
                }`}
              >
                <span className={`transition-colors ${activeTab === tab.id ? 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-500 dark:group-hover:text-slate-300'}`}>{tab.icon}</span>
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${tab.badgeColor}`}>
                    {tab.badge}
                  </span>
                )}
                {/* Keyboard shortcut hint */}
                <span className={`absolute -top-0 right-1 text-[9px] font-mono transition-opacity opacity-0 group-hover:opacity-100 ${activeTab === tab.id ? 'text-[var(--pro-azure-light)]/60 opacity-100' : 'text-slate-400 dark:text-slate-600'}`}>
                  {idx + 1}
                </span>
              </button>
            ))}
          </div>

          {/* Description strip */}
          <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Info className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
              <span className="text-xs text-slate-500 dark:text-slate-400">{activeTabConfig.description}</span>
            </div>
            <span className="text-[10px] text-slate-400 dark:text-slate-600 font-mono hidden sm:flex items-center gap-1">
              <kbd className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1 rounded text-slate-500 dark:text-slate-400">/</kbd> lookup
              <span className="mx-1">·</span>
              <kbd className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1 rounded text-slate-500 dark:text-slate-400">?</kbd> shortcuts
            </span>
          </div>

          {/* Tab content */}
          <div className="p-5">
            {activeTab === 'by-role'   && <ByRoleView />}
            {activeTab === 'matrix'    && <MatrixView />}
            {activeTab === 'diff'      && <DiffView />}
            {activeTab === 'groups'    && <GroupView />}
            {activeTab === 'coverage'  && <CoverageView />}
            {activeTab === 'routes'    && <RoutesView />}
            {activeTab === 'ifrs'      && <IFRSView />}
            {activeTab === 'ovds'      && <OvdsView />}
            {activeTab === 'risk'      && <RiskView complianceScore={complianceScore} criticalPermissions={criticalPermissions} sodRules={sodRules} />}
            {activeTab === 'sod'       && <SodView sodRules={sodRules} sodRemediation={sodRemediation} />}
            {activeTab === 'simulate'  && <SimulateView />}
            {activeTab === 'audit'     && <AuditView auditEvents={auditEvents} />}
            {activeTab === 'policy'    && <PolicyView />}
            {activeTab === 'smart-rules' && <SmartRulesView />}
            {activeTab === 'app-access' && <AppAccessView />}
            {activeTab === 'overrides' && <OverridesView />}
            {activeTab === 'custom-roles' && <CustomRolesCrudView />}
            {activeTab === 'permissions'  && <PermissionsCrudView />}
            {activeTab === 'security-policy' && <SecurityPolicyPanel />}
          </div>
        </div>{/* end tab container */}

        {/* -- Footer ---------------------------------------------------- */}
        <div className="flex items-center justify-between text-xs text-slate-400 dark:text-slate-600 pt-1 pb-2 border-t border-slate-200 dark:border-slate-800">
          <span className="flex items-center gap-1.5">
            <Shield className="w-3 h-3 text-[var(--pro-azure)]/70" />
            RBAC Engine v2 — deny-by-default · explicit grant model
          </span>
          <span className="hidden sm:block">SPURADMIN &amp; SUPERADMIN bypass all permission checks</span>
        </div>
      </div>

      {/* -- Modals -------------------------------------------------------- */}
      {showLookup && <PermissionLookupModal onClose={() => setShowLookup(false)} />}
      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}
    </div>
  );
}
