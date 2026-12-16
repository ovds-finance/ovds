/* eslint-disable */
// Extracted from RolePermissions.tsx
// Exports: useRbacStaticData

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

import { usePageTitle } from "../../../hooks/usePageTitle";
import { useRbac } from "../../../hooks/useRbac";
import { orpc } from "../../../lib/orpc";
import {
  rbac, ROLE_METADATA, ROLE_HIERARCHY, ROLE_GROUPS,
  ROUTE_PERMISSIONS, RESOURCE_DOMAINS_FLAT, PERMISSION_GROUPS, SENSITIVE_ROUTES,
  type AppRole, type Permission,
} from "../../../rbac";
import { useAuth } from "../../../rbac/AuthContext";
import api from "../../../services/api";
import { fmtDateTime } from "../../../utils/fmt";


// -- Derived constants used throughout the page --------------------------------
// ROUTE_PERMISSIONS is the alias for ROUTE_POLICY in this codebase
export const ROUTE_POLICY = ROUTE_PERMISSIONS;

// Build ROLE_PERMISSIONS from rbac.permissionsFor for each role
export const ROLE_PERMISSIONS: Record<AppRole, Permission[]> = Object.fromEntries(
  (Object.keys(ROLE_HIERARCHY) as AppRole[]).map(role => [role, rbac.permissionsFor(role)])
) as Record<AppRole, Permission[]>;

// -----------------------------------------------------------------------------
// Types & Constants
// -----------------------------------------------------------------------------

export type ViewMode =
  | 'by-role' | 'matrix' | 'diff' | 'groups' | 'coverage'
  | 'routes' | 'ifrs' | 'ovds' | 'risk' | 'sod' | 'simulate' | 'audit' | 'policy' | 'smart-rules' | 'app-access'
  | 'overrides'
  | 'custom-roles' | 'permissions' | 'security-policy';

export interface SodRule {
  id: string;
  name: string;
  risk: 'critical' | 'high' | 'medium' | 'low';
  perm1: Permission;
  perm2: Permission;
  description: string;
}

export const ALL_ROLES = Object.keys(ROLE_HIERARCHY) as AppRole[];

export const ROLE_TEMPLATES: { label: string; role: AppRole; icon: string }[] = [
  { label: 'Accounting / Accountant', role: 'ACCOUNTING', icon: 'ACCOUNTING' },
  { label: 'Manager', role: 'ADMIN', icon: 'ADMIN' },
  { label: 'Employee', role: 'EMPLOYEE', icon: 'EMPLOYEE' },
  { label: 'Customer / Client', role: 'CLIENT', icon: 'CLIENT' },
];

const allPerms: { name: string; id: string }[] = Object.values(PERMISSION_GROUPS).flatMap(g => g.permissions.map(p => ({ name: p, id: p })));

export function applyTemplate(templateRole: AppRole): Set<string> {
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

export function calcRiskScore(role: AppRole): number {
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

export function riskColor(score: number): string {
  if (score >= 61) return 'text-rose-400';
  if (score >= 31) return 'text-amber-400';
  return 'text-[var(--pro-azure-light)]';
}

export function riskBg(score: number): string {
  if (score >= 61) return 'bg-rose-500/10 border-rose-500/30';
  if (score >= 31) return 'bg-amber-500/10 border-amber-500/30';
  return 'bg-[var(--pro-azure-50)]0/10 border-slate-200';
}

export function riskLabel(score: number): string {
  if (score >= 61) return 'High Risk';
  if (score >= 31) return 'Medium Risk';
  return 'Low Risk';
}

export function permRiskColor(perm: Permission): string {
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

export function isSensitivePerm(perm: Permission): boolean {
  return CRITICAL_PERMISSIONS_FALLBACK.includes(perm);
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

export function sodRiskBadge(risk: SodRule['risk']): string {
  if (risk === 'critical') return 'bg-rose-500/20 text-rose-300 border border-rose-500/40';
  if (risk === 'high') return 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
  return 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40';
}

// -----------------------------------------------------------------------------
// CSV Export utility
// -----------------------------------------------------------------------------

export function exportCSV(filename: string, rows: string[][]) {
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

export interface AuditEvent {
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

export function useRbacStaticData(companyId?: string | null) {
  const { data: sodRulesRaw } = useQuery({
    queryKey: ['rbac', 'sod-rules', companyId ?? ''],
    queryFn: () => sodRulesApi.list(companyId),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const { data: auditEventsRaw } = useQuery({
    queryKey: ['rbac', 'audit-events', companyId ?? ''],
    queryFn: () => auditEventCatalogApi.list(companyId),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const { data: permissionsRaw } = useQuery({
    queryKey: ['rbac', 'permissions', companyId ?? ''],
    queryFn: () => permissionsApi.list({ companyId }),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  // Map API SodRuleDTO → local SodRule shape
  const sodRules: SodRule[] = useMemo(() => {
    if (sodRulesRaw && sodRulesRaw.length > 0) {
      return sodRulesRaw.map(r => ({
        id: r.id,
        name: r.name,
        risk: r.risk as SodRule['risk'],
        perm1: r.perm1 as Permission,
        perm2: r.perm2 as Permission,
        description: r.description,
      }));
    }
    return SOD_RULES_FALLBACK;
  }, [sodRulesRaw]);

  // Build remediation map from API (DTO carries remediation[]) or fall back
  const sodRemediation: Record<string, string[]> = useMemo(() => {
    if (sodRulesRaw && sodRulesRaw.length > 0) {
      return Object.fromEntries(
        sodRulesRaw
          .filter(r => r.remediation && r.remediation.length > 0)
          .map(r => [r.id, r.remediation!])
      );
    }
    return SOD_REMEDIATION_FALLBACK;
  }, [sodRulesRaw]);

  // Map API AuditEventCatalogDTO → local AuditEvent shape
  const auditEvents: AuditEvent[] = useMemo(() => {
    if (auditEventsRaw && auditEventsRaw.length > 0) {
      return auditEventsRaw.map(e => ({
        permission: e.permission as Permission,
        event: e.event,
        severity: e.severity as AuditEvent['severity'],
        regulation: e.regulation,
        retentionYears: e.retentionYears,
      }));
    }
    return AUDIT_EVENTS_FALLBACK;
  }, [auditEventsRaw]);

  // Build critical permissions list from API (isCritical flag) or fall back
  const criticalPermissions: Permission[] = useMemo(() => {
    if (permissionsRaw && permissionsRaw.length > 0) {
      const crit = permissionsRaw
        .filter(p => p.isCritical)
        .map(p => p.key as Permission);
      return crit.length > 0 ? crit : CRITICAL_PERMISSIONS_FALLBACK;
    }
    return CRITICAL_PERMISSIONS_FALLBACK;
  }, [permissionsRaw]);

  return { sodRules, sodRemediation, auditEvents, criticalPermissions };
}

// -----------------------------------------------------------------------------
// Shared UI helpers
// -----------------------------------------------------------------------------

