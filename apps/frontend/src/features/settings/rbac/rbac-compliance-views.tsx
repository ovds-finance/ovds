/* eslint-disable */
// Extracted from RolePermissions.tsx
// Exports: IFRSView, OvdsView, SmartRulesView, RiskView, SodView, SimulateView, AuditView

import api from '../../../services/api';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PERMISSION_GROUPS, RESOURCE_DOMAINS_FLAT, ROLE_HIERARCHY, ROLE_METADATA, SENSITIVE_ROUTES, rbac } from '../../../rbac';
import type { AppRole, Permission } from '../../../rbac';
import { calcRiskScore, exportCSV, isSensitivePerm, riskColor, riskLabel, sodRiskBadge } from './rbac-data';
import { Activity, AlertCircle, AlertOctagon, AlertTriangle, ArrowRight, BarChart2, BarChart3, BookOpen, Check, CheckCircle2, CheckSquare, ChevronDown, ChevronRight, Crosshair, Download, FlaskConical, HelpCircle, History, Info, Kanban, Lightbulb, Lock, Play, RefreshCw, Scale, Search, ShieldCheck, Star, TrendingUp, User, XSquare, Zap } from 'lucide-react';
import { MfaBadge, PermChip, RiskBadge, RoleBadge } from './rbac-badges';
import { useCompanyId } from '../../../features/settings/rbac/rbac-policy-views';
import { useQuery } from '@tanstack/react-query';
import { ALL_ROLES } from './rbac-data';
import type { SodRule, AuditEvent } from './rbac-data';
export function IFRSView() {
  const ifrsPerms = useMemo(() => PERMISSION_GROUPS['ifrs']?.permissions ?? [], []);
  const bankingPerms = useMemo(() => PERMISSION_GROUPS['banking']?.permissions ?? [], []);
  const extAuditPerms = useMemo(() => PERMISSION_GROUPS['external_audit']?.permissions ?? [], []);

  const ifrsRoles: AppRole[] = ['IFRS_OFFICER', 'OVDS', 'ACCOUNTING', 'AUDITOR', 'EXTERNAL_AUDITOR', 'BANK_LIAISON', 'SPURADMIN', 'SUPERADMIN'];

  function PermMatrix({ perms, title }: { perms: Permission[]; title: string }) {
    return (
      <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-700/50 bg-slate-100/80 dark:bg-slate-800/80">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h3>
        </div>
        <div className="overflow-auto">
          <table className="text-xs w-full">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-700/50">
                <th className="text-left px-3 py-2 text-slate-500 dark:text-slate-400 font-medium min-w-[200px]">Permission</th>
                {ifrsRoles.map(r => (
                  <th key={r} className="px-2 py-2 text-center min-w-[70px]">
                    <span className="text-slate-500 dark:text-slate-400" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontSize: '10px' }}>
                      {ROLE_METADATA[r].label}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {perms.map((perm, i) => (
                <tr key={perm} className={`border-b border-slate-200/40 dark:border-slate-700/20 ${i % 2 === 0 ? 'bg-slate-50/40 dark:bg-slate-900/20' : ''}`}>
                  <td className="px-3 py-1.5 font-mono text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-1">
                      {isSensitivePerm(perm) && <Star className="w-2.5 h-2.5 text-yellow-400" />}
                      {perm}
                    </div>
                  </td>
                  {ifrsRoles.map(role => (
                    <td key={role} className={`text-center py-1.5 ${rbac.can(role, perm) ? 'text-[var(--pro-azure-light)]' : 'text-slate-700'}`}>
                      {rbac.can(role, perm) ? <Check className="w-3 h-3 mx-auto" /> : <span>—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-cyan-500/5 border border-cyan-500/20 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-2">
          <Scale className="w-5 h-5 text-cyan-400" />
          <h2 className="text-sm font-semibold text-cyan-300">IFRS & Banking Compliance Matrix</h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          AFIS-aligned permission matrix for IFRS 9 (ECL), IFRS 10 (Consolidation), IFRS 12 (Disclosures), IFRS 16 (Leases), Banking Operations, and External Audit.
        </p>
      </div>
      <PermMatrix perms={ifrsPerms} title="IFRS Compliance Permissions (AFIS)" />
      <PermMatrix perms={bankingPerms} title="Banking Operations Permissions" />
      <PermMatrix perms={extAuditPerms} title="External Audit Permissions" />
    </div>
  );
}

// -----------------------------------------------------------------------------
// ovds / Role Guide View
// -----------------------------------------------------------------------------

export function OvdsView() {
  const [expandedRole, setExpandedRole] = useState<AppRole | null>(null);

  return (
    <div className="space-y-4">
      <div className="bg-[var(--pro-azure-50)]0/5 rounded-xl border border-[var(--pro-azure)]/20 p-5 mb-4">
        <div className="flex items-center gap-3 mb-2">
          <BookOpen className="w-5 h-5 text-[var(--pro-azure-light)]" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Role & Access Guide</h2>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          The enterprise authorization framework follows a strict <span className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] font-semibold">deny-by-default</span> principle. 
          Use this guide to understand the functional scope and privilege level of each system role.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {ALL_ROLES.sort((a, b) => ROLE_HIERARCHY[b] - ROLE_HIERARCHY[a]).map(role => {
          const meta = ROLE_METADATA[role];
          const score = calcRiskScore(role);
          const domainSummary = rbac.summary(role);
          const isExpanded = expandedRole === role;

          return (
            <div key={role} className={`group rounded-xl border transition-all duration-200 ${
              isExpanded 
                ? 'bg-white dark:bg-slate-900 border-[var(--pro-azure)]/40 shadow-lg shadow-green-500/10' 
                : 'bg-slate-50/80 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 hover:border-slate-200 hover:bg-slate-100/40 dark:bg-slate-800/40'
            }`}>
              <button
                onClick={() => setExpandedRole(isExpanded ? null : role)}
                className="w-full flex items-center gap-4 px-5 py-4 text-left"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  isExpanded ? 'bg-[var(--pro-azure-50)]0/20 border-slate-200' : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 group-hover:border-slate-200'
                }`}>
                  <User className={`w-5 h-5 ${isExpanded ? 'text-[var(--pro-azure-light)]' : 'text-slate-500 dark:text-slate-400'}`} />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{meta.label}</span>
                    <span className="text-[10px] font-mono text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded uppercase tracking-wider">{role}</span>
                    <RiskBadge score={score} />
                  </div>
                  <p className="text-xs text-slate-500 truncate">{meta.description}</p>
                </div>

                <div className="flex items-center gap-6 shrink-0 ml-4">
                  <div className="hidden md:block text-right">
                    <div className="text-[10px] text-slate-500 uppercase tracking-tighter font-bold">Permissions</div>
                    <div className="text-xs font-mono text-[var(--pro-azure-light)]">{rbac.permissionsFor(role).length}</div>
                  </div>
                  <div className="hidden md:block text-right">
                    <div className="text-[10px] text-slate-500 uppercase tracking-tighter font-bold">Hierarchy</div>
                    <div className="text-xs font-mono text-slate-600 dark:text-slate-300">{ROLE_HIERARCHY[role]}</div>
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="w-5 h-5 text-[var(--pro-azure-light)]" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-slate-600 group-hover:text-[var(--pro-azure-light)]/50" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="px-5 pb-5 pt-1 space-y-6 animate-fade-in">
                  <div className="h-px bg-gradient-to-r from-[var(--pro-azure)]/30 to-transparent mb-4" />
                  
                  <div className="ovds-grid-layout cols-4">
                    {domainSummary.filter(d => d.level !== 'none').map(d => (
                      <div key={d.domain} className="bg-slate-100/40 dark:bg-slate-800/40 rounded-xl p-3 border border-slate-200/80 dark:border-slate-700/50">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">{d.domain}</span>
                          <div className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            d.level === 'admin' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 
                            d.level === 'write' ? 'bg-[var(--pro-azure-50)]0/10 text-[var(--pro-azure-light)] border border-[var(--pro-azure)]/20' : 
                            'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}>
                            {d.level.toUpperCase()}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-slate-200 dark:bg-slate-700 rounded-full h-1 overflow-hidden">
                            <div className="bg-[var(--pro-azure-50)]0 h-full rounded-full" style={{ width: `${d.pct}%` }} />
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">{d.pct}%</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                        <ShieldCheck className="w-3 h-3 text-[var(--pro-azure)]" />
                        Explicitly Granted Capabilities
                      </h4>
                      <span className="text-[10px] text-slate-600 font-mono">Total: {rbac.permissionsFor(role).length}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {rbac.permissionsFor(role).map(p => (
                        <span key={p} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                          isSensitivePerm(p) 
                            ? 'bg-rose-500/5 border-rose-500/20 text-rose-300' 
                            : 'bg-slate-100/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-200'
                        }`}>
                          {isSensitivePerm(p) && <AlertTriangle className="w-3 h-3 text-rose-400" />}
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * SmartRulesView: Context-aware RBAC visualization.
 * Shows how permissions change based on metadata (amounts, status, ownership).
 */
export function SmartRulesView() {
  return (
    <div className="space-y-6">
      <div className="bg-[var(--pro-azure-50)]0/5 rounded-xl border border-[var(--pro-azure)]/20 p-5">
        <div className="flex items-center gap-3 mb-2">
          <Zap className="w-5 h-5 text-[var(--pro-azure-light)] animate-pulse" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Smart Contextual Rules</h2>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-3xl">
          Contextual RBAC adds a layer of "intelligence" to standard permissions. 
          Rules can evaluate transaction amounts, document status, and entity relationships in real-time.
        </p>
      </div>

      <div className="ovds-grid-layout cols-2">
        <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
            <Kanban className="w-4 h-4 text-[var(--pro-azure-light)]" />
            Active Smart Constraints
          </h3>
          <div className="space-y-4">
            {Object.entries(rbac.rules ?? {}).map(([perm]) => (
              <div key={perm} className="group bg-slate-100/30 dark:bg-slate-800/30 border border-slate-200/80 dark:border-slate-700/50 rounded-xl p-4 hover:border-slate-200 transition-all">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-[var(--pro-azure)] dark:text-green-300">{perm}</span>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--pro-azure-50)]0/10 text-[var(--pro-azure-light)] text-[10px] font-bold border border-[var(--pro-azure)]/20 uppercase">Active</span>
                </div>
                <div className="ovds-body mb-3">
                  {perm === 'payroll:approve' && "ovds can approve any amount; ACCOUNTING is capped at 500,000 ETB per run."}
                  {perm === 'fund_transfers:approve' && "BANK_LIAISON restricted to transfers ≤ 100,000 ETB. Higher amounts require ovds."}
                  {perm === 'invoices:write' && "Modifications restricted to documents in 'DRAFT' status across all roles."}
                  {perm === 'reports:financial:full' && "EXTERNAL_AUDITOR access restricted to assigned company boundaries only."}
                  {perm === 'users:delete' && "Strict administrative lock: only root-level admins can execute deletions."}
                </div>
                <div className="flex items-center gap-2 mt-auto pt-2 border-t border-slate-200/60 dark:border-slate-700/30">
                  <div className="text-[10px] text-slate-500 font-bold uppercase">Affected:</div>
                  <div className="flex gap-1">
                    {rbac.rolesWithPermission(perm as Permission).slice(0, 4).map(r => (
                      <span key={r} className="text-[9px] bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded">{r}</span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[var(--pro-azure-light)]" />
              Runtime Evaluation
            </h3>
            <div className="bg-white dark:bg-slate-950 rounded-xl p-4 border border-slate-200 dark:border-slate-800 font-mono text-[11px] leading-relaxed">
              <div className="text-slate-500 mb-2">// Example Smart Check</div>
              <div className="flex gap-2">
                <span className="text-[var(--pro-azure-light)]">const</span>
                <span className="text-slate-700 dark:text-slate-200">canApprove</span>
                <span className="text-[var(--pro-azure-light)]">=</span>
                <span className="text-slate-700 dark:text-slate-200">rbac.can(</span>
              </div>
              <div className="pl-4">
                <span className="text-amber-300">'ACCOUNTING'</span>,
                <br />
                <span className="text-amber-300">'payroll:approve'</span>,
                <br />
                {"{"} <span className="text-[var(--pro-azure)] dark:text-green-300">amount:</span> <span className="text-orange-300">750000</span> {"}"}
              </div>
              <div className="text-slate-700 dark:text-slate-200">);</div>
              <div className="mt-2 text-slate-500 flex items-center gap-2">
                <ArrowRight className="w-3 h-3" />
                <span>Result: <span className="text-rose-400">false</span> (Exceeds limit)</span>
              </div>
            </div>
          </div>

          <div className="bg-[var(--pro-azure-50)]0/5 border border-[var(--pro-azure)]/20 rounded-2xl p-6">
            <h3 className="text-sm font-bold text-[var(--pro-azure-light)] mb-3 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              Compliance Impact
            </h3>
            <ul className="space-y-3">
              <li className="flex gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--pro-azure-50)]0 shrink-0 mt-1.5" />
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-bold">Fraud Prevention:</span> Limits risk of unauthorized large disbursements by junior staff.
                </div>
              </li>
              <li className="flex gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--pro-azure-50)]0 shrink-0 mt-1.5" />
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-bold">Audit Accuracy:</span> Ensures historical data cannot be modified after finalization.
                </div>
              </li>
              <li className="flex gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--pro-azure-50)]0 shrink-0 mt-1.5" />
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-bold">Data Privacy:</span> Automates tenant isolation for external consultants and auditors.
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// Risk Scoring View
// -----------------------------------------------------------------------------

export function RiskView({ complianceScore, criticalPermissions, sodRules }: { complianceScore: number; criticalPermissions: Permission[]; sodRules: SodRule[] }) {
  const roleScores = useMemo(() =>
    ALL_ROLES.map(role => ({ role, score: calcRiskScore(role) }))
      .sort((a, b) => b.score - a.score)
  , []);

  const maxScore = useMemo(() => Math.max(...roleScores.map(r => r.score)), [roleScores]);

  const criticalPermsData = useMemo(() =>
    criticalPermissions.map(perm => ({
      perm,
      roles: rbac.rolesWithPermission(perm),
    })).sort((a, b) => a.roles.length - b.roles.length)
  , [criticalPermissions]);

  const privilegeCreep = useMemo(() => {
    return ALL_ROLES.filter(role => {
      const permCount = rbac.permissionsFor(role).length;
      const hierarchyWeight = ROLE_HIERARCHY[role];
      const expectedMax = hierarchyWeight * 2.5;
      return permCount > expectedMax && role !== 'SPURADMIN' && role !== 'SUPERADMIN';
    });
  }, []);

  const sodConflicts = useMemo(() =>
    sodRules.filter(rule =>
      ALL_ROLES.some(role => rbac.can(role, rule.perm1) && rbac.can(role, rule.perm2))
    ).length
  , [sodRules]);

  return (
    <div className="space-y-6">
      {/* Compliance score banner */}
      <div className={`rounded-xl border p-4 flex items-center gap-4 ${
        complianceScore >= 80 ? 'bg-[var(--pro-azure-50)]0/5 border-[var(--pro-azure)]/20' :
        complianceScore >= 50 ? 'bg-amber-500/5 border-amber-500/20' :
        'bg-rose-500/5 border-rose-500/20'
      }`}>
        <div className="relative w-16 h-16 shrink-0">
          <svg viewBox="0 0 36 36" className="w-16 h-16 -rotate-90">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-slate-700" />
            <circle cx="18" cy="18" r="15.9" fill="none" strokeWidth="2.5"
              strokeDasharray={`${complianceScore} ${100 - complianceScore}`}
              strokeLinecap="round"
              className={complianceScore >= 80 ? 'text-[var(--pro-azure-light)]' : complianceScore >= 50 ? 'text-amber-400' : 'text-rose-400'}
              stroke="currentColor"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`text-sm font-bold ${complianceScore >= 80 ? 'text-[var(--pro-azure-light)]' : complianceScore >= 50 ? 'text-amber-400' : 'text-rose-400'}`}>
              {complianceScore}
            </span>
          </div>
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">Overall Compliance Score</h3>
            <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${
              complianceScore >= 80 ? 'bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure)] dark:text-green-300 border-slate-200' :
              complianceScore >= 50 ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' :
              'bg-rose-500/20 text-rose-300 border-rose-500/30'
            }`}>
              {complianceScore >= 80 ? 'COMPLIANT' : complianceScore >= 50 ? 'NEEDS REVIEW' : 'AT RISK'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Score is penalised by SoD conflicts (−8 each) and high-risk roles (−4 each).
            {complianceScore < 80 && ' Resolve SoD conflicts and review high-risk role assignments to improve.'}
          </p>
          <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
            <span>SoD penalty: <span className="text-rose-400 font-mono">−{sodConflicts * 8}</span></span>
            <span>High-risk penalty: <span className="text-amber-400 font-mono">−{ALL_ROLES.filter(r => calcRiskScore(r) >= 61).length * 4}</span></span>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="ovds-grid-layout cols-3">
        <div className="bg-rose-500/5 border border-rose-500/20 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-rose-400">
            {roleScores.filter(r => r.score >= 61).length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">High Risk Roles</div>
          <div className="ovds-caption">Score 61-100</div>
        </div>
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-amber-400">
            {roleScores.filter(r => r.score >= 31 && r.score < 61).length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Medium Risk Roles</div>
          <div className="ovds-caption">Score 31-60</div>
        </div>
        <div className="bg-[var(--pro-azure-50)]0/5 border border-[var(--pro-azure)]/20 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-[var(--pro-azure-light)]">
            {roleScores.filter(r => r.score < 31).length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Low Risk Roles</div>
          <div className="ovds-caption">Score 0-30</div>
        </div>
      </div>

      {/* Bar chart */}
      <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-[var(--pro-azure-light)]" />
            Risk Score Distribution
          </h3>
          <button
            onClick={() => {
              const rows = [['Role','Label','Risk Score','Risk Level','Permissions','Hierarchy Weight']];
              roleScores.forEach(({ role, score }) => {
                rows.push([role, ROLE_METADATA[role].label, String(score), riskLabel(score), String(rbac.permissionsFor(role).length), String(ROLE_HIERARCHY[role])]);
              });
              exportCSV('risk-scores.csv', rows);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-200 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 text-xs rounded-lg transition-colors"
          >
            <Download className="w-3 h-3" />
            Export
          </button>
        </div>
        <div className="space-y-2">
          {roleScores.map(({ role, score }) => {
            const meta = ROLE_METADATA[role];
            const barWidth = maxScore > 0 ? (score / maxScore) * 100 : 0;
            return (
              <div key={role} className="flex items-center gap-3">
                <div className="w-32 shrink-0 flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${meta.color.dot}`} />
                  <span className="text-xs text-slate-600 dark:text-slate-300 truncate">{meta.label}</span>
                </div>
                <div className="flex-1 bg-slate-200/50 dark:bg-slate-700/50 rounded-full h-4 relative overflow-hidden">
                  <div
                    className={`h-4 rounded-full transition-all ${score >= 61 ? 'bg-rose-500/70' : score >= 31 ? 'bg-amber-500/70' : 'bg-[var(--pro-azure-50)]0/70'}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <div className="w-16 shrink-0 flex items-center gap-1">
                  <span className={`text-xs font-bold ${riskColor(score)}`}>{score}</span>
                  <span className="ovds-caption">/100</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="ovds-grid-layout cols-2">
        {/* Critical Permissions Panel */}
        <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 p-4">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-rose-400" />
            Critical Permissions
            <span className="text-xs text-slate-500 ml-auto">sorted by rarity</span>
          </h3>
          <div className="space-y-2">
            {criticalPermsData.map(({ perm, roles }) => (
              <div key={perm} className="flex items-center gap-3 py-1.5 border-b border-slate-200/60 dark:border-slate-700/30 last:border-0">
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-mono text-rose-300">{perm}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {roles.length === 0 ? (
                    <span className="ovds-caption">No roles</span>
                  ) : (
                    <>
                      {roles.slice(0, 3).map(r => (
                        <span key={r} className={`px-1.5 py-0.5 rounded text-xs ${ROLE_METADATA[r].color.badge}`}>
                          {ROLE_METADATA[r].label}
                        </span>
                      ))}
                      {roles.length > 3 && <span className="ovds-caption">+{roles.length - 3}</span>}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Privilege Creep */}
        <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 p-4">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-amber-400" />
            Privilege Creep Detector
          </h3>
          {privilegeCreep.length === 0 ? (
            <div className="flex items-center gap-2 text-[var(--pro-azure-light)] text-sm py-4">
              <CheckCircle2 className="w-4 h-4" />
              No privilege creep detected
            </div>
          ) : (
            <div className="space-y-2">
              {privilegeCreep.map(role => {
                const permCount = rbac.permissionsFor(role).length;
                const expectedMax = Math.round(ROLE_HIERARCHY[role] * 2.5);
                return (
                  <div key={role} className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-1">
                      <RoleBadge role={role} />
                      <span className="text-xs text-amber-400 font-bold">{permCount} perms</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Expected max ~{expectedMax} based on hierarchy weight {ROLE_HIERARCHY[role]}
                    </div>
                    <div className="text-xs text-amber-300 mt-1">
                      +{permCount - expectedMax} excess permissions
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Domain Permission Heatmap */}
      <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-700/50 bg-slate-100/80 dark:bg-slate-800/80 flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[var(--pro-azure-light)]" />
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Domain Access Heatmap</h3>
          <span className="text-xs text-slate-500 ml-auto">admin = red · write = amber · read = green · none = dark</span>
        </div>
        <div className="overflow-auto p-4">
          <div className="min-w-max">
            {/* Column headers — roles */}
            <div className="flex gap-px mb-px">
              <div className="w-36 shrink-0" />
              {ALL_ROLES.sort((a, b) => ROLE_HIERARCHY[b] - ROLE_HIERARCHY[a]).map(role => (
                <div key={role} className="w-10 flex items-end justify-center pb-1" style={{ height: 80 }}>
                  <span className="text-[9px] text-slate-500 dark:text-slate-400 font-medium leading-none"
                    style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
                    {ROLE_METADATA[role].label}
                  </span>
                </div>
              ))}
            </div>
            {/* Rows — domains */}
            {Object.keys(PERMISSION_GROUPS).map((domain, di) => (
              <div key={domain} className="flex gap-px mb-px">
                <div className={`w-36 shrink-0 flex items-center px-2 text-[10px] text-slate-500 dark:text-slate-400 capitalize ${di % 2 === 0 ? 'bg-slate-50/60 dark:bg-slate-900/30' : ''}`}>
                  {domain.replace(/_/g, ' ')}
                </div>
                {ALL_ROLES.sort((a, b) => ROLE_HIERARCHY[b] - ROLE_HIERARCHY[a]).map(role => {
                  const domainPerms = PERMISSION_GROUPS[domain]?.permissions ?? [];
                  const granted = domainPerms.filter(p => rbac.can(role, p));
                  const hasAdmin = granted.some(p => p.includes(':delete') || p.includes(':approve') || p.includes(':admin') || p.includes(':certify') || p.includes(':deploy'));
                  const hasWrite = granted.some(p => p.includes(':write') || p.includes(':generate') || p.includes(':file') || p.includes(':calculate'));
                  const hasRead  = granted.some(p => p.includes(':read'));
                  const cellColor = granted.length === 0 ? 'bg-slate-100/60 dark:bg-slate-800/60'
                    : hasAdmin ? 'bg-rose-500/40 hover:bg-rose-500/60'
                    : hasWrite ? 'bg-amber-500/35 hover:bg-amber-500/55'
                    : hasRead  ? 'bg-[var(--pro-azure-50)]0/30 hover:bg-[var(--pro-azure-dark)]/50'
                    : 'bg-slate-600/40';
                  return (
                    <div
                      key={role}
                      title={`${ROLE_METADATA[role].label} / ${domain}: ${granted.length} perms`}
                      className={`w-10 h-6 transition-colors cursor-default ${cellColor}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// Segregation of Duties (SoD) View
// -----------------------------------------------------------------------------

export function SodView({ sodRules, sodRemediation }: { sodRules: SodRule[]; sodRemediation: Record<string, string[]> }) {
  const results = useMemo(() => {
    return sodRules.map(rule => {
      const conflictingRoles = ALL_ROLES.filter(role =>
        rbac.can(role, rule.perm1) && rbac.can(role, rule.perm2)
      );
      return { ...rule, conflictingRoles, pass: conflictingRoles.length === 0 };
    });
  }, []);

  const totalConflicts = results.filter(r => !r.pass).length;
  const affectedRoles = new Set(results.flatMap(r => r.conflictingRoles));
  const compliantRoles = ALL_ROLES.filter(role => !affectedRoles.has(role));

  const criticalFails = results.filter(r => !r.pass && r.risk === 'critical').length;
  const highFails = results.filter(r => !r.pass && r.risk === 'high').length;

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="ovds-grid-layout cols-4">
        <div className={`rounded-xl border p-4 text-center ${totalConflicts > 0 ? 'bg-rose-500/5 border-rose-500/20' : 'bg-[var(--pro-azure-50)]0/5 border-[var(--pro-azure)]/20'}`}>
          <div className={`text-2xl font-bold ${totalConflicts > 0 ? 'text-rose-400' : 'text-[var(--pro-azure-light)]'}`}>
            {totalConflicts}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">SoD Conflicts</div>
        </div>
        <div className="bg-rose-500/5 border border-rose-500/20 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-rose-400">{criticalFails}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Critical Violations</div>
        </div>
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-amber-400">{highFails}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">High Risk Violations</div>
        </div>
        <div className="bg-[var(--pro-azure-50)]0/5 border border-[var(--pro-azure)]/20 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-[var(--pro-azure-light)]">{affectedRoles.size}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Affected Roles</div>
        </div>
      </div>

      {/* SoD Rules Table */}
      <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-700/50 bg-slate-100/80 dark:bg-slate-800/80 flex items-center gap-2">
          <Scale className="w-4 h-4 text-[var(--pro-azure-light)]" />
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Segregation of Duties Rules</h3>
          <button
            onClick={() => {
              const rows = [['Rule ID','Name','Risk','Status','Perm 1','Perm 2','Conflicting Roles']];
              results.forEach(r => rows.push([r.id, r.name, r.risk, r.pass ? 'PASS' : 'FAIL', r.perm1, r.perm2, r.conflictingRoles.map(role => ROLE_METADATA[role].label).join('; ')]));
              exportCSV('sod-report.csv', rows);
            }}
            className="ml-auto flex items-center gap-1.5 px-2.5 py-1 bg-slate-200 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 text-xs rounded-lg transition-colors"
          >
            <Download className="w-3 h-3" />
            Export
          </button>
        </div>
        <div className="divide-y divide-slate-700/30">
          {results.map(rule => {
            const remediation = sodRemediation[rule.id] ?? [];
            return (
              <div key={rule.id} className={`p-4 ${!rule.pass ? 'bg-rose-950/10' : ''}`}>
                <div className="flex items-start gap-4">
                  <div className="shrink-0 mt-0.5">
                    {rule.pass ? (
                      <CheckCircle2 className="w-5 h-5 text-[var(--pro-azure-light)]" />
                    ) : (
                      <AlertOctagon className="w-5 h-5 text-rose-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-[10px] font-mono text-slate-600 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">{rule.id}</span>
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{rule.name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${sodRiskBadge(rule.risk)}`}>
                        {rule.risk.toUpperCase()}
                      </span>
                      <span className={`ml-auto px-2 py-0.5 rounded-full text-xs font-bold ${rule.pass ? 'bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure)] dark:text-green-300 border border-slate-200' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'}`}>
                        {rule.pass ? '✓ PASS' : '✗ FAIL'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">{rule.description}</p>
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                      <PermChip perm={rule.perm1} />
                      <span className="text-slate-600 text-xs font-bold">AND</span>
                      <PermChip perm={rule.perm2} />
                    </div>
                    {!rule.pass && (
                      <>
                        {rule.conflictingRoles.length > 0 && (
                          <div className="flex items-center gap-2 flex-wrap mb-3">
                            <span className="text-xs text-rose-400 font-semibold shrink-0">Conflicting roles:</span>
                            {rule.conflictingRoles.map(r => (
                              <span key={r} className={`px-2 py-0.5 rounded-full text-xs border ${ROLE_METADATA[r].color.badge}`}>
                                {ROLE_METADATA[r].label}
                              </span>
                            ))}
                          </div>
                        )}
                        {remediation.length > 0 && (
                          <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3">
                            <div className="flex items-center gap-1.5 mb-2">
                              <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              <span className="text-xs font-semibold text-amber-300">Remediation suggestions</span>
                            </div>
                            <ul className="space-y-1.5">
                              {remediation.map((tip, i) => (
                                <li key={i} className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
                                  <ArrowRight className="w-3 h-3 text-amber-500/60 shrink-0 mt-0.5" />
                                  {tip}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compliant Roles */}
      <div className="bg-[var(--pro-azure-50)]0/5 border border-[var(--pro-azure)]/20 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-[var(--pro-azure)] dark:text-green-300 mb-3 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" />
          Compliant Roles (Zero SoD Conflicts)
        </h3>
        <div className="flex flex-wrap gap-2">
          {compliantRoles.map(role => (
            <span key={role} className={`px-2 py-1 rounded-full text-xs border ${ROLE_METADATA[role].color.badge}`}>
              {ROLE_METADATA[role].label}
            </span>
          ))}
          {compliantRoles.length === 0 && (
            <span className="ovds-caption">All roles have at least one SoD conflict.</span>
          )}
        </div>
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// Simulate View
// -----------------------------------------------------------------------------

const DOMAIN_ACTIONS = ['read', 'write', 'approve', 'delete', 'export', 'admin'] as const;
type DomainAction = typeof DOMAIN_ACTIONS[number];

export function SimulateView() {
  const [selectedRole, setSelectedRole] = useState<AppRole>('OVDS');
  const [search, setSearch] = useState('');
  const [permQuery, setPermQuery] = useState('');
  const [scenarioRole, setScenarioRole] = useState<AppRole>('OVDS');
  const [scenarioAction, setScenarioAction] = useState('');
  const [scenarioResource, setScenarioResource] = useState('');
  const [scenarioResult, setScenarioResult] = useState<null | { allowed: boolean; reason: string }>(null);
  const [expandedDomains, setExpandedDomains] = useState<Set<string>>(new Set(['OVDS', 'payroll']));

  const perms = useMemo(() => new Set(rbac.permissionsFor(selectedRole)), [selectedRole]);
  const domainSummary = useMemo(() => rbac.summary(selectedRole), [selectedRole]);

  const filteredDomains = useMemo(() => {
    if (!search) return domainSummary;
    return domainSummary.filter(d =>
      d.domain.toLowerCase().includes(search.toLowerCase()) ||
      d.granted.some(p => p.toLowerCase().includes(search.toLowerCase()))
    );
  }, [domainSummary, search]);

  const permQueryResults = useMemo(() => {
    if (!permQuery.trim()) return [];
    const q = permQuery.trim().toLowerCase();
    return ALL_ROLES.filter(role => {
      const rolePerms = rbac.permissionsFor(role);
      return rolePerms.some(p => p.toLowerCase().includes(q));
    });
  }, [permQuery]);

  function toggleDomain(domain: string) {
    setExpandedDomains(prev => {
      const next = new Set(prev);
      if (next.has(domain)) next.delete(domain);
      else next.add(domain);
      return next;
    });
  }

  function runScenario() {
    if (!scenarioAction || !scenarioResource) {
      setScenarioResult({ allowed: false, reason: 'Please specify both action and resource.' });
      return;
    }
    const permStr = `${scenarioResource}:${scenarioAction}` as Permission;
    const allowed = rbac.can(scenarioRole, permStr);
    const isCritical = isSensitivePerm(permStr);
    const mfaRequired = Array.from(SENSITIVE_ROUTES).some(r => r.includes(scenarioResource));

    if (allowed) {
      setScenarioResult({
        allowed: true,
        reason: `${ROLE_METADATA[scenarioRole].label} has the permission "${permStr}".${isCritical ? ' ⚠️ This is a critical permission.' : ''}${mfaRequired ? ' 🔐 MFA step-up may be required.' : ''}`,
      });
    } else {
      setScenarioResult({
        allowed: false,
        reason: `${ROLE_METADATA[scenarioRole].label} does NOT have "${permStr}". This permission is not in their grant list.`,
      });
    }
  }

  function canDomainAction(domain: string, action: DomainAction): boolean {
    const domainPerms = RESOURCE_DOMAINS_FLAT[domain] ?? [];
    return domainPerms.some(p => {
      if (!perms.has(p)) return false;
      if (action === 'read') return p.includes(':read');
      if (action === 'write') return p.includes(':write') || p.includes(':generate') || p.includes(':calculate');
      if (action === 'approve') return p.includes(':approve') || p.includes(':verify') || p.includes(':finalize');
      if (action === 'delete') return p.includes(':delete');
      if (action === 'export') return p.includes(':export');
      if (action === 'admin') return p.includes(':admin') || p.includes(':config') || p.includes(':deploy');
      return false;
    });
  }

  const riskScore = useMemo(() => calcRiskScore(selectedRole), [selectedRole]);

  return (
    <div className="space-y-6">
      {/* Role selector */}
      <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 p-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-[var(--pro-azure-light)]" />
            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">Simulate Role:</label>
            <select
              value={selectedRole}
              onChange={e => setSelectedRole(e.target.value as AppRole)}
              className="bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:border-teal-400"
            >
              {ALL_ROLES.sort((a, b) => ROLE_HIERARCHY[b] - ROLE_HIERARCHY[a]).map(r => (
                <option key={r} value={r}>{ROLE_METADATA[r].label} ({r})</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <RoleBadge role={selectedRole} />
            <RiskBadge score={riskScore} />
            <span className="ovds-caption">{perms.size} permissions</span>
          </div>
          <div className="ml-auto relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Filter domains..."
              className="pl-8 pr-3 py-1.5 bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg text-xs text-slate-600 dark:text-slate-300 placeholder-slate-500 focus:outline-none focus:border-teal-400 w-48"
            />
          </div>
        </div>
      </div>

      {/* Domain capability matrix */}
      <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-700/50 bg-slate-100/80 dark:bg-slate-800/80">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Domain Capabilities</h3>
        </div>
        <div className="overflow-auto">
          <table className="text-xs w-full">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-700/50 bg-slate-100/60 dark:bg-slate-800/60">
                <th className="text-left px-4 py-2 text-slate-500 dark:text-slate-400 font-medium min-w-[160px]">Domain</th>
                <th className="text-center px-3 py-2 text-slate-500 dark:text-slate-400 font-medium">Level</th>
                {DOMAIN_ACTIONS.map(a => (
                  <th key={a} className="text-center px-3 py-2 text-slate-500 dark:text-slate-400 font-medium capitalize">{a}</th>
                ))}
                <th className="text-center px-3 py-2 text-slate-500 dark:text-slate-400 font-medium">MFA</th>
              </tr>
            </thead>
            <tbody>
              {filteredDomains.map((d, i) => {
                const mfaRoutes = Array.from(SENSITIVE_ROUTES).filter(r => r.includes(d.domain.replace('_', '-')));
                const hasMfa = mfaRoutes.length > 0;
                const isExpanded = expandedDomains.has(d.domain);

                return (
                  <React.Fragment key={d.domain}>
                    <tr
                      className={`border-b border-slate-200/40 dark:border-slate-700/20 cursor-pointer hover:bg-slate-100/80 dark:bg-slate-700/20 ${i % 2 === 0 ? 'bg-slate-50/40 dark:bg-slate-900/20' : ''} ${d.level === 'none' ? 'opacity-40' : ''}`}
                      onClick={() => d.level !== 'none' && toggleDomain(d.domain)}
                    >
                      <td className="px-4 py-2 font-medium text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-2">
                          {d.level !== 'none' && (
                            isExpanded ? <ChevronDown className="w-3 h-3 text-slate-500" /> : <ChevronRight className="w-3 h-3 text-slate-500" />
                          )}
                          {d.domain}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                          d.level === 'admin' ? 'bg-rose-500/20 text-rose-300' :
                          d.level === 'write' ? 'bg-amber-500/20 text-amber-300' :
                          d.level === 'read' ? 'bg-[var(--pro-azure-50)]0/15 text-[var(--pro-azure)] dark:text-green-300' :
                          'bg-slate-200 dark:bg-slate-700 text-slate-500'
                        }`}>
                          {d.level.toUpperCase()}
                        </span>
                      </td>
                      {DOMAIN_ACTIONS.map(action => {
                        const can = canDomainAction(d.domain, action);
                        return (
                          <td key={action} className="px-3 py-2 text-center">
                            {can ? (
                              <CheckSquare className="w-3.5 h-3.5 text-[var(--pro-azure-light)] mx-auto" />
                            ) : (
                              <XSquare className="w-3.5 h-3.5 text-slate-700 mx-auto" />
                            )}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-center">
                        {hasMfa ? <MfaBadge /> : <span className="text-slate-700">—</span>}
                      </td>
                    </tr>
                    {isExpanded && d.granted.length > 0 && (
                      <tr className="border-b border-slate-200/40 dark:border-slate-700/20 bg-slate-50/80 dark:bg-slate-900/40">
                        <td colSpan={9} className="px-8 py-2">
                          <div className="flex flex-wrap gap-1.5">
                            {d.granted.map(p => <PermChip key={p} perm={p} showMfa={isSensitivePerm(p)} />)}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ovds-grid-layout cols-2">
        {/* Try a Permission */}
        <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 p-4">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-[var(--pro-azure-light)]" />
            Try a Permission
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Type a permission string to see which roles have it.</p>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input
              value={permQuery}
              onChange={e => setPermQuery(e.target.value)}
              placeholder="e.g. payroll:approve"
              className="w-full pl-8 pr-3 py-2 bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg text-xs text-slate-600 dark:text-slate-300 placeholder-slate-500 focus:outline-none focus:border-teal-400 font-mono"
            />
          </div>
          {permQuery && (
            <div>
              {permQueryResults.length > 0 ? (
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">{permQueryResults.length} roles match:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {permQueryResults.map(r => (
                      <span key={r} className={`px-2 py-0.5 rounded-full text-xs border ${ROLE_METADATA[r].color.badge}`}>
                        {ROLE_METADATA[r].label}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <HelpCircle className="w-3.5 h-3.5" />
                  No roles have a permission matching "{permQuery}"
                </div>
              )}
            </div>
          )}
        </div>

        {/* Scenario Tester */}
        <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 p-4">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-violet-400" />
            Scenario Tester
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">Pick a role, action, and resource to test access.</p>
          {/* Quick-fill examples */}
          <div className="flex flex-wrap gap-1.5 mb-3">
            {[
              { role: 'OVDS' as AppRole,       resource: 'payroll',        action: 'approve' },
              { role: 'ACCOUNTING' as AppRole,    resource: 'vat',            action: 'file' },
              { role: 'BANK_LIAISON' as AppRole,  resource: 'banking',        action: 'kyc:approve' },
              { role: 'EMPLOYEE' as AppRole,      resource: 'fund_transfers', action: 'approve' },
              { role: 'AUDITOR' as AppRole,       resource: 'audit_logs',     action: 'write' },
              { role: 'HR' as AppRole,            resource: 'payroll',        action: 'generate' },
            ].map(ex => (
              <button
                key={`${ex.role}-${ex.resource}-${ex.action}`}
                onClick={() => { setScenarioRole(ex.role); setScenarioResource(ex.resource); setScenarioAction(ex.action); setScenarioResult(null); }}
                className="px-2 py-1 bg-slate-200/60 dark:bg-slate-700/60 hover:bg-slate-200 dark:bg-slate-700 border border-slate-300/80 dark:border-slate-600/50 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-200 text-[10px] font-mono rounded transition-colors"
              >
                {ex.role.split('_')[0]}:{ex.resource}:{ex.action}
              </button>
            ))}
          </div>
          <div className="space-y-2 mb-3">
            <select
              value={scenarioRole}
              onChange={e => setScenarioRole(e.target.value as AppRole)}
              className="w-full text-xs bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 text-slate-600 dark:text-slate-300"
            >
              {ALL_ROLES.map(r => <option key={r} value={r}>{ROLE_METADATA[r].label}</option>)}
            </select>
            <div className="flex gap-2">
              <input
                value={scenarioResource}
                onChange={e => setScenarioResource(e.target.value)}
                placeholder="resource (e.g. payroll)"
                className="flex-1 text-xs bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 text-slate-600 dark:text-slate-300 placeholder-slate-500 font-mono focus:outline-none focus:border-teal-400"
              />
              <span className="text-slate-500 self-center">:</span>
              <input
                value={scenarioAction}
                onChange={e => setScenarioAction(e.target.value)}
                placeholder="action (e.g. approve)"
                className="flex-1 text-xs bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 text-slate-600 dark:text-slate-300 placeholder-slate-500 font-mono focus:outline-none focus:border-teal-400"
              />
            </div>
            <button
              onClick={runScenario}
              className="w-full py-2 bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] text-white text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Play className="w-3.5 h-3.5" />
              Test Scenario
            </button>
          </div>
          {scenarioResult && (
            <div className={`rounded-lg p-3 text-xs ${scenarioResult.allowed ? 'bg-[var(--pro-azure-50)]0/10 border border-slate-200 text-[var(--pro-azure)] dark:text-green-300' : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'}`}>
              <div className="flex items-start gap-2">
                {scenarioResult.allowed ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{scenarioResult.reason}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// Audit Intelligence View
// -----------------------------------------------------------------------------

export function AuditView({ auditEvents }: { auditEvents: AuditEvent[] }) {
  const companyId = useCompanyId();
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');
  const [liveTab, setLiveTab] = useState<'live' | 'intelligence'>('live');

  // ── Live ACCESS_DENIED feed ───────────────────────────────────────────────
  const { data: denialData, isLoading: denialLoading, refetch: refetchDenials } = useQuery({
    queryKey: ['access-denials', companyId],
    queryFn: async () => {
      const res = await api.get('/security/access-denials', {
        params: { ...(companyId ? { companyId } : {}), take: 50 },
      });
      return res.data?.data as {
        data: Array<{
          id: string;
          userId: string | null;
          username: string | null;
          email: string | null;
          role: string | null;
          companyId: string | null;
          reason: string | null;
          permissions: string[];
          createdAt: string;
        }>;
        pagination: { total: number; pages: number };
        summary: { total: number; last24h: number };
      };
    },
    refetchInterval: 30_000, // poll every 30 s
    staleTime: 20_000,
  });

  const filtered = useMemo(() => {
    let events = auditEvents;
    if (search) events = events.filter(e => e.permission.toLowerCase().includes(search.toLowerCase()) || e.event.toLowerCase().includes(search.toLowerCase()));
    if (severityFilter !== 'all') events = events.filter(e => e.severity === severityFilter);
    return events.sort((a, b) => {
      const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    });
  }, [search, severityFilter]);

  const stats = useMemo(() => ({
    critical: auditEvents.filter(e => e.severity === 'critical').length,
    high: auditEvents.filter(e => e.severity === 'high').length,
    medium: auditEvents.filter(e => e.severity === 'medium').length,
    low: auditEvents.filter(e => e.severity === 'low').length,
  }), [auditEvents]);

  function severityBadge(severity: AuditEvent['severity']): string {
    if (severity === 'critical') return 'bg-rose-500/20 text-rose-300 border border-rose-500/40';
    if (severity === 'high') return 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
    if (severity === 'medium') return 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40';
    return 'bg-slate-500/20 text-slate-500 dark:text-slate-400 border border-slate-500/40';
  }

  const handleExport = () => {
    const rows = [['Permission', 'Audit Event', 'Severity', 'Regulation', 'Retention (Years)', 'Roles with Access']];
    filtered.forEach(e => {
      const roles = rbac.rolesWithPermission(e.permission).map(r => ROLE_METADATA[r].label).join(', ');
      rows.push([e.permission, e.event, e.severity, e.regulation, String(e.retentionYears), roles]);
    });
    exportCSV('audit-intelligence.csv', rows);
  };

  return (
    <div className="space-y-6">

      {/* ── Tab switcher: Live Feed vs Intelligence ── */}
      <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1 w-fit">
        {(['live', 'intelligence'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setLiveTab(tab)}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              liveTab === tab
                ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            {tab === 'live' ? (
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                Live Denials
                {denialData?.summary?.last24h != null && denialData.summary.last24h > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-500 text-[9px] font-extrabold">
                    {denialData.summary.last24h}
                  </span>
                )}
              </span>
            ) : 'Event Intelligence'}
          </button>
        ))}
      </div>

      {liveTab === 'live' ? (
        <div className="space-y-4">
          {/* Live summary row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl border border-rose-500/20 bg-rose-500/5">
              <p className="text-xl font-bold text-rose-400 tabular-nums">
                {denialData?.summary?.total ?? '—'}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-semibold uppercase tracking-wider">Total Denials</p>
            </div>
            <div className="p-3.5 rounded-xl border border-amber-500/20 bg-amber-500/5">
              <p className="text-xl font-bold text-amber-400 tabular-nums">
                {denialData?.summary?.last24h ?? '—'}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-semibold uppercase tracking-wider">Last 24 h</p>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50">
              <p className="text-xl font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                {denialData?.pagination?.total ?? '—'}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-semibold uppercase tracking-wider">In View</p>
            </div>
          </div>

          {/* Denial feed */}
          <div className="ovds-widget-card overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 text-rose-500" />
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Access Denied Events</span>
                <span className="text-[10px] text-slate-400 font-mono">action = ACCESS_DENIED</span>
              </div>
              <button
                onClick={() => refetchDenials()}
                className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-[var(--pro-azure)] transition-colors"
              >
                <RefreshCw className="w-3 h-3" /> Refresh
              </button>
            </div>

            {denialLoading ? (
              <div className="p-6 space-y-2">
                {[1,2,3].map(i => <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />)}
              </div>
            ) : !denialData?.data?.length ? (
              <div className="p-8 text-center">
                <CheckCircle2 className="w-8 h-8 text-[var(--pro-azure)] mx-auto mb-2" />
                <p className="text-sm text-slate-500">No access denials recorded. Your ABAC policies are clean.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {denialData.data.map(denial => (
                  <div key={denial.id} className="px-4 py-3 hover:bg-rose-500/5 transition-colors">
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-lg bg-rose-500/10 flex items-center justify-center shrink-0 mt-0.5">
                        <AlertOctagon className="w-3.5 h-3.5 text-rose-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {denial.username ?? denial.email ?? denial.userId ?? 'unknown'}
                          </span>
                          {denial.role && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
                              {denial.role}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 ml-auto">
                            {new Date(denial.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5 leading-relaxed">
                          {denial.reason ?? 'No reason recorded'}
                        </p>
                        {denial.permissions.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {denial.permissions.map(p => (
                              <code key={p} className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 font-mono">
                                {p}
                              </code>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
      <div className="space-y-6">
      {/* Summary cards */}
      <div className="ovds-grid-layout cols-4">
        <div className="bg-rose-500/5 border border-rose-500/20 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-rose-400">{stats.critical}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Critical Events</div>
        </div>
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-amber-400">{stats.high}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">High Severity</div>
        </div>
        <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-yellow-400">{stats.medium}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Medium Severity</div>
        </div>
        <div className="bg-slate-500/5 border border-slate-500/20 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-slate-500 dark:text-slate-400">{stats.low}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Low Severity</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search permissions or events..."
            className="w-full pl-9 pr-4 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-600 dark:text-slate-300 placeholder-slate-500 focus:outline-none focus:border-teal-400" />
        </div>
        <select value={severityFilter} onChange={e => setSeverityFilter(e.target.value as typeof severityFilter)}
          className="text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 text-slate-600 dark:text-slate-300">
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <button onClick={handleExport}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] text-white text-xs font-medium rounded-lg transition-colors">
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
        <span className="ovds-caption">{filtered.length} events</span>
      </div>

      {/* Audit events table */}
      <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-700/50 bg-slate-100/80 dark:bg-slate-800/80 flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--pro-azure-light)]" />
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Audit Intelligence Matrix</h3>
          <span className="text-xs text-slate-500 ml-auto">Regulatory compliance & retention requirements</span>
        </div>
        <div className="overflow-auto">
          <table className="text-xs w-full">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                <th className="text-left px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Permission</th>
                <th className="text-left px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Audit Event</th>
                <th className="text-center px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Severity</th>
                <th className="text-left px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Regulation</th>
                <th className="text-center px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Retention</th>
                <th className="text-left px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Roles with Access</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((event, i) => {
                const roles = rbac.rolesWithPermission(event.permission);
                return (
                  <tr key={event.permission} className={`border-b border-slate-200/60 dark:border-slate-700/30 ${i % 2 === 0 ? 'bg-slate-50/40 dark:bg-slate-900/20' : ''}`}>
                    <td className="px-4 py-2">
                      <PermChip perm={event.permission} showMfa={isSensitivePerm(event.permission)} />
                    </td>
                    <td className="px-4 py-2 text-slate-600 dark:text-slate-300">{event.event}</td>
                    <td className="px-4 py-2 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${severityBadge(event.severity)}`}>
                        {event.severity.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-slate-500 dark:text-slate-400 font-mono text-xs">{event.regulation}</td>
                    <td className="px-4 py-2 text-center">
                      <span className="text-slate-600 dark:text-slate-300 font-bold">{event.retentionYears}</span>
                      <span className="text-slate-500 ml-1">yrs</span>
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex flex-wrap gap-1">
                        {roles.slice(0, 4).map(r => (
                          <span key={r} className={`px-1.5 py-0.5 rounded text-xs ${ROLE_METADATA[r].color.badge}`}>
                            {ROLE_METADATA[r].label}
                          </span>
                        ))}
                        {roles.length > 4 && <span className="text-slate-500 text-xs">+{roles.length - 4}</span>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Compliance note */}
      <div className="bg-[var(--pro-azure-50)]0/5 border border-[var(--pro-azure)]/20 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-[var(--pro-azure-light)] shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-semibold text-[var(--pro-azure)] dark:text-green-300 mb-1">Audit Log Retention Policy</h4>
            <p className="ovds-body">
              All audit events are automatically logged with immutable timestamps. Retention periods are based on Ethiopian regulatory requirements (Commercial Code 2021, VAT Proclamation 1341/2024, Income Tax 979/2016, NBE Directives) and international standards (ISO 27001, IFRS, FATF). Critical events (payroll approval, fund transfers, VAT filing, KYC approval, AML flags) are retained for 10 years minimum.
            </p>
          </div>
        </div>
      </div>
    </div>
      )} {/* end intelligence tab */}
    </div>
  );
}


// -----------------------------------------------------------------------------
// Permission Lookup Modal
// -----------------------------------------------------------------------------

export function PermissionLookupModal({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const allPerms = useMemo(() => {
    const set = new Set<Permission>();
    Object.values(RESOURCE_DOMAINS_FLAT).forEach(ps => ps.forEach(p => set.add(p)));
    return Array.from(set).sort();
  }, []);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return allPerms.filter(p => p.includes(q)).slice(0, 20).map(p => ({
      permission: p,
      roles: rbac.rolesWithPermission(p),
      denied: ALL_ROLES.filter(r => !rbac.can(r, p)),
    }));
  }, [query, allPerms]);

  return (
    <div className="fixed inset-0 z-[300] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search permissions… e.g. payroll:approve, vat:file"
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="flex-1 text-sm bg-transparent outline-none text-slate-800 dark:text-slate-200 placeholder-slate-400"
          />
          <div className="flex items-center gap-1">
            <kbd className="text-xs font-mono text-slate-400 bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 px-1.5 py-0.5 rounded">Esc</kbd>
          </div>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto">
          {query.trim() === '' ? (
            <div className="px-6 py-10 text-center">
              <Lock className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Permission lookup</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Type to find which roles have a permission.
              </p>
              <div className="flex items-center justify-center gap-2 flex-wrap mt-4">
                {['payroll:approve', 'vat:file', 'users:delete', 'fund_transfers:approve'].map(ex => (
                  <button key={ex} onClick={() => setQuery(ex)}
                    className="text-xs font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[var(--pro-azure)] hover:text-[var(--pro-azure-dark)] dark:hover:text-[var(--pro-azure-light)] px-2 py-1 rounded transition-colors">
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">No permissions match <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">"{query}"</span></p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {results.map(({ permission, roles, denied }) => (
                <div key={permission} className="px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <div className="flex items-center gap-2 mb-2.5">
                    <span className="font-mono text-sm font-semibold text-slate-800 dark:text-slate-100">{permission}</span>
                    {isSensitivePerm(permission) && <Star className="w-3.5 h-3.5 text-yellow-400 shrink-0" />}
                    <span className="ml-auto text-xs font-semibold text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)] bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10 px-2 py-0.5 rounded-full border border-[var(--pro-azure-100)] dark:border-[var(--pro-azure)]/20 shrink-0">
                      {roles.length} / {ALL_ROLES.length} roles
                    </span>
                  </div>
                  {roles.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-2">
                      {roles.map(r => <RoleBadge key={r} role={r} />)}
                    </div>
                  )}
                  {denied.length > 0 && roles.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {denied.map(r => (
                        <span key={r} className="inline-flex items-center px-1.5 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 line-through">
                          {ROLE_METADATA[r].label}
                        </span>
                      ))}
                    </div>
                  )}
                  {roles.length === 0 && (
                    <p className="text-xs text-rose-500 dark:text-rose-400">No role has this permission.</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer hint */}
        {results.length > 0 && (
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Strikethrough roles = permission denied. <span className="text-yellow-500">★</span> = critical permission requiring MFA.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// Policy Export View
// -----------------------------------------------------------------------------

