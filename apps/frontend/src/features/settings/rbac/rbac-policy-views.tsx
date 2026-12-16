/* eslint-disable */
// Extracted from RolePermissions.tsx
// Exports: PolicyView, AppAccessView, OverridesView

import api from '../../../services/api';
import toast from 'react-hot-toast';
import { useEffect, useMemo, useState } from 'react';
import { ROLE_GROUPS, ROLE_HIERARCHY, ROLE_METADATA, SENSITIVE_ROUTES, rbac } from '../../../rbac';
import type { AppRole, Permission } from '../../../rbac';
import { calcRiskScore, exportCSV, isSensitivePerm } from './rbac-data';
import { Activity, AlertCircle, BookOpen, Check, CheckCheck, ChevronDown, ChevronRight, Download, FileText, Fingerprint, FlaskConical, Gauge, History, Lock, GitCompare, Grid3x3, Keyboard, Layers, Package, RefreshCw, Route, Scale, Search, Shield, ShieldCheck, User, Users, X, Zap } from 'lucide-react';
import { MfaBadge, PermChip, RiskBadge } from './rbac-badges';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { permissionCatalog } from '@ovds/shared';
import { advancedAccessApi } from '@ovds/features/settings';
import type { RolePermissionOverrideDTO } from '@ovds/features/settings';
import { ALL_ROLES, ROLE_PERMISSIONS, ROUTE_POLICY } from './rbac-data';
import type { ViewMode } from './rbac-data';
export function PolicyView() {
  const [compareA, setCompareA] = useState<AppRole>('OVDS');
  const [compareB, setCompareB] = useState<AppRole>('ACCOUNTING');
  const [exportFormat, setExportFormat] = useState<'csv' | 'json'>('csv');
  const [exportScope, setExportScope] = useState<'all' | AppRole>('all');
  const [justExported, setJustExported] = useState(false);

  // -- Deep role comparison --------------------------------------------------
  const domainSummaryA = useMemo(() => rbac.summary(compareA), [compareA]);
  const domainSummaryB = useMemo(() => rbac.summary(compareB), [compareB]);
  const metaA = ROLE_METADATA[compareA];
  const metaB = ROLE_METADATA[compareB];
  const scoreA = useMemo(() => calcRiskScore(compareA), [compareA]);
  const scoreB = useMemo(() => calcRiskScore(compareB), [compareB]);

  const domainKeys = useMemo(() =>
    Array.from(new Set([...domainSummaryA.map(d => d.domain), ...domainSummaryB.map(d => d.domain)])).sort()
  , [domainSummaryA, domainSummaryB]);

  const domainMapA = useMemo(() => Object.fromEntries(domainSummaryA.map(d => [d.domain, d])), [domainSummaryA]);
  const domainMapB = useMemo(() => Object.fromEntries(domainSummaryB.map(d => [d.domain, d])), [domainSummaryB]);

  const levelOrder = { admin: 3, write: 2, read: 1, none: 0 } as const;
  type Level = keyof typeof levelOrder;

  function levelBadge(level: string) {
    if (level === 'admin') return 'bg-rose-500/20 text-rose-300 border-rose-500/30';
    if (level === 'write') return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    if (level === 'read')  return 'bg-[var(--pro-azure-50)]0/15 text-[var(--pro-azure)] dark:text-green-300 border-[var(--pro-azure)]/20';
    return 'bg-slate-200/50 dark:bg-slate-700/50 text-slate-500 border-slate-600/30';
  }

  function levelIcon(level: string) {
    if (level === 'admin') return '●●●';
    if (level === 'write') return '●●○';
    if (level === 'read')  return '●○○';
    return '○○○';
  }

  function getRoleGroup(role: AppRole): string {
    for (const [groupKey, group] of Object.entries(ROLE_GROUPS)) {
      if (group.roles.includes(role)) return groupKey;
    }
    return 'external';
  }

  // -- Policy export ---------------------------------------------------------
  const handleExport = () => {
    const rolesToExport = exportScope === 'all' ? ALL_ROLES : [exportScope];

    if (exportFormat === 'json') {
      const policy: Record<string, { permissions: Permission[]; hierarchy: number; group: string; riskScore: number }> = {};
      rolesToExport.forEach(role => {
        policy[role] = {
          permissions: rbac.permissionsFor(role),
          hierarchy: ROLE_HIERARCHY[role],
          group: getRoleGroup(role),
          riskScore: calcRiskScore(role),
        };
      });
      const blob = new Blob([JSON.stringify(policy, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = exportScope === 'all' ? 'rbac-policy.json' : `rbac-policy-${exportScope.toLowerCase()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const rows = [['Role', 'Label', 'Group', 'Hierarchy', 'Risk Score', 'Permission', 'Domain', 'Level', 'Critical']];
      rolesToExport.forEach(role => {
        const summary = rbac.summary(role);
        summary.forEach(d => {
          d.granted.forEach(p => {
            rows.push([
              role,
              ROLE_METADATA[role].label,
              getRoleGroup(role),
              String(ROLE_HIERARCHY[role]),
              String(calcRiskScore(role)),
              p,
              d.domain,
              d.level,
              isSensitivePerm(p) ? 'yes' : 'no',
            ]);
          });
        });
      });
      exportCSV(exportScope === 'all' ? 'rbac-policy-full.csv' : `rbac-policy-${exportScope.toLowerCase()}.csv`, rows);
    }

    setJustExported(true);
    setTimeout(() => setJustExported(false), 2000);
  };

  // -- Sensitive route guard analysis ----------------------------------------
  const sensitiveRouteAnalysis = useMemo(() => {
    return Array.from(SENSITIVE_ROUTES).sort().map(route => {
      const requiredPerm = ROUTE_POLICY[route];
      const accessibleRoles = requiredPerm
        ? ALL_ROLES.filter(r => rbac.can(r, requiredPerm as Permission))
        : ALL_ROLES;
      return { route, requiredPerm, accessibleRoles };
    });
  }, []);

  return (
    <div className="space-y-6">

      {/* -- Policy Export ----------------------------------------------- */}
      <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-700/50 bg-slate-100/80 dark:bg-slate-800/80">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <Download className="w-4 h-4 text-[var(--pro-azure-light)]" />
            Policy Export
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">Export the full RBAC policy as JSON or CSV for documentation, audits, or CI/CD pipelines.</p>
        </div>
        <div className="p-5 flex flex-wrap items-end gap-4">
          <div className="space-y-1">
            <label className="text-xs text-slate-500 font-medium">Format</label>
            <div className="flex gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5">
              {(['csv', 'json'] as const).map(f => (
                <button key={f} onClick={() => setExportFormat(f)}
                  className={`px-3 py-1.5 rounded text-xs font-bold transition-all ${exportFormat === f ? 'bg-[var(--pro-azure)] text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-200'}`}>
                  {f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-500 font-medium">Scope</label>
            <select value={exportScope} onChange={e => setExportScope(e.target.value as 'all' | AppRole)}
              className="text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-600 dark:text-slate-300 focus:outline-none focus:border-teal-400">
              <option value="all">All Roles</option>
              {ALL_ROLES.sort((a, b) => ROLE_HIERARCHY[b] - ROLE_HIERARCHY[a]).map(r => (
                <option key={r} value={r}>{ROLE_METADATA[r].label}</option>
              ))}
            </select>
          </div>
          <button onClick={handleExport}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              justExported
                ? 'bg-[var(--pro-azure)] text-white'
                : 'bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] text-white'
            }`}>
            {justExported ? <CheckCheck className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            {justExported ? 'Exported!' : `Export ${exportFormat.toUpperCase()}`}
          </button>
          <div className="text-xs text-slate-500 ml-auto">
            {exportScope === 'all'
              ? `${ALL_ROLES.length} roles · ${Object.values(ROLE_PERMISSIONS).reduce((s, p) => s + p.length, 0)} total grants`
              : `${rbac.permissionsFor(exportScope as AppRole).length} permissions`}
          </div>
        </div>
      </div>

      {/* -- Deep Role Comparison ---------------------------------------- */}
      <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-700/50 bg-slate-100/80 dark:bg-slate-800/80 flex items-center gap-3 flex-wrap">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-violet-400" />
            Deep Role Comparison
          </h3>
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            <select value={compareA} onChange={e => setCompareA(e.target.value as AppRole)}
              className="text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 text-slate-600 dark:text-slate-300">
              {ALL_ROLES.map(r => <option key={r} value={r}>{ROLE_METADATA[r].label}</option>)}
            </select>
            <span className="text-slate-600 text-xs font-bold">vs</span>
            <select value={compareB} onChange={e => setCompareB(e.target.value as AppRole)}
              className="text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 text-slate-600 dark:text-slate-300">
              {ALL_ROLES.map(r => <option key={r} value={r}>{ROLE_METADATA[r].label}</option>)}
            </select>
            <button
              onClick={() => {
                const rows = [['Domain', `${compareA} Level`, `${compareB} Level`, `${compareA} Perms`, `${compareB} Perms`]];
                domainKeys.forEach(d => {
                  const a = domainMapA[d]; const b = domainMapB[d];
                  rows.push([d, a?.level ?? 'none', b?.level ?? 'none', (a?.granted ?? []).join('; '), (b?.granted ?? []).join('; ')]);
                });
                exportCSV(`compare-${compareA}-vs-${compareB}.csv`, rows);
              }}
              className="flex items-center gap-1 px-2 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 text-xs rounded-lg transition-colors"
            >
              <Download className="w-3 h-3" /> Export
            </button>
          </div>
        </div>

        {/* Role header cards */}
        <div className="grid grid-cols-2 gap-px bg-slate-200/30 dark:bg-slate-700/30">
          {([{ role: compareA, meta: metaA, score: scoreA }, { role: compareB, meta: metaB, score: scoreB }] as const).map(({ role, meta, score }) => (
            <div key={role} className="p-4 bg-slate-50/50 dark:bg-slate-900/50">
              <div className="flex items-center gap-2 mb-1">
                <span className={`w-2.5 h-2.5 rounded-full ${meta.color.dot}`} />
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{meta.label}</span>
                <RiskBadge score={score} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{meta.description}</p>
              <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                <span>{rbac.permissionsFor(role).length} perms</span>
                <span>H:{ROLE_HIERARCHY[role]}</span>
                <span className="font-mono">{role}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Domain-by-domain comparison table */}
        <div className="overflow-auto">
          <table className="text-xs w-full">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                <th className="text-left px-4 py-2.5 text-slate-500 dark:text-slate-400 font-medium min-w-[160px]">Domain</th>
                <th className="text-center px-4 py-2.5 font-semibold min-w-[120px]">
                  <span className={`px-2 py-0.5 rounded text-xs ${metaA.color.badge}`}>{metaA.label}</span>
                </th>
                <th className="text-center px-4 py-2.5 font-semibold min-w-[120px]">
                  <span className={`px-2 py-0.5 rounded text-xs ${metaB.color.badge}`}>{metaB.label}</span>
                </th>
                <th className="text-center px-4 py-2.5 text-slate-500 dark:text-slate-400 font-medium">Δ</th>
              </tr>
            </thead>
            <tbody>
              {domainKeys.map((domain, i) => {
                const a = domainMapA[domain];
                const b = domainMapB[domain];
                const lvlA = (a?.level ?? 'none') as Level;
                const lvlB = (b?.level ?? 'none') as Level;
                const diff = levelOrder[lvlB] - levelOrder[lvlA];
                return (
                  <tr key={domain} className={`border-b border-slate-200/60 dark:border-slate-700/30 ${i % 2 === 0 ? 'bg-slate-50/40 dark:bg-slate-900/20' : ''}`}>
                    <td className="px-4 py-2 font-medium text-slate-600 dark:text-slate-300 capitalize">{domain.replace(/_/g, ' ')}</td>
                    <td className="px-4 py-2 text-center">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-mono ${levelBadge(lvlA)}`}>
                        {levelIcon(lvlA)} {lvlA}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-center">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-mono ${levelBadge(lvlB)}`}>
                        {levelIcon(lvlB)} {lvlB}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-center">
                      {diff > 0 && <span className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] font-bold text-xs">▲ {compareB.split('_')[0]}</span>}
                      {diff < 0 && <span className="text-rose-400 font-bold text-xs">▼ {compareA.split('_')[0]}</span>}
                      {diff === 0 && <span className="text-slate-600 text-xs">—</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* -- Sensitive Route Guard Analysis ------------------------------ */}
      <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-700/50 bg-slate-100/80 dark:bg-slate-800/80">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <Fingerprint className="w-4 h-4 text-violet-400" />
            Sensitive Route Guard Analysis
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Routes in <code className="text-[var(--pro-azure-light)] bg-[var(--pro-azure-50)]0/10 px-1 rounded">SENSITIVE_ROUTES</code> require MFA step-up. Shows which roles can access each and the required permission.
          </p>
        </div>
        <div className="overflow-auto">
          <table className="text-xs w-full">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                <th className="text-left px-4 py-2.5 text-slate-500 dark:text-slate-400 font-medium min-w-[200px]">Route</th>
                <th className="text-left px-4 py-2.5 text-slate-500 dark:text-slate-400 font-medium">Required Permission</th>
                <th className="text-center px-4 py-2.5 text-slate-500 dark:text-slate-400 font-medium">MFA</th>
                <th className="text-left px-4 py-2.5 text-slate-500 dark:text-slate-400 font-medium">Accessible By</th>
                <th className="text-center px-4 py-2.5 text-slate-500 dark:text-slate-400 font-medium">Role Count</th>
              </tr>
            </thead>
            <tbody>
              {sensitiveRouteAnalysis.map(({ route, requiredPerm, accessibleRoles }, i) => (
                <tr key={route} className={`border-b border-slate-200/60 dark:border-slate-700/30 ${i % 2 === 0 ? 'bg-slate-50/40 dark:bg-slate-900/20' : ''}`}>
                  <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-300">{route}</td>
                  <td className="px-4 py-2.5">
                    {requiredPerm
                      ? <PermChip perm={requiredPerm as Permission} />
                      : <span className="text-slate-600 text-xs">—</span>}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <MfaBadge />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {accessibleRoles.slice(0, 5).map(r => (
                        <span key={r} className={`px-1.5 py-0.5 rounded text-xs ${ROLE_METADATA[r].color.badge}`}>
                          {ROLE_METADATA[r].label}
                        </span>
                      ))}
                      {accessibleRoles.length > 5 && (
                        <span className="text-slate-500 text-xs self-center">+{accessibleRoles.length - 5}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <span className={`text-xs font-bold ${accessibleRoles.length <= 3 ? 'text-[var(--pro-azure-light)]' : accessibleRoles.length <= 7 ? 'text-amber-400' : 'text-rose-400'}`}>
                      {accessibleRoles.length}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// Keyboard Shortcuts Modal
// -----------------------------------------------------------------------------

export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  const shortcuts = [
    { key: '1–9', desc: 'Jump to tab by number' },
    { key: '/', desc: 'Open permission lookup' },
    { key: '?', desc: 'Toggle this shortcuts panel' },
    { key: 'Esc', desc: 'Close modals / panels' },
  ];
  const tabShortcuts = [
    { key: '1', desc: 'By Role' },
    { key: '2', desc: 'Matrix' },
    { key: '3', desc: 'Diff' },
    { key: '4', desc: 'Groups' },
    { key: '5', desc: 'Coverage' },
    { key: '6', desc: 'Routes' },
    { key: '7', desc: 'IFRS' },
    { key: '8', desc: 'Role Guide' },
    { key: '9', desc: 'Risk' },
  ];
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center px-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[var(--pro-azure)]" />
            Keyboard Shortcuts
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-3">
          {/* Global shortcuts */}
          <div>
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Global</p>
            <div className="space-y-1.5">
              {shortcuts.map(s => (
                <div key={s.key} className="flex items-center justify-between">
                  <span className="text-xs text-slate-600 dark:text-slate-300">{s.desc}</span>
                  <kbd className="text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded">{s.key}</kbd>
                </div>
              ))}
            </div>
          </div>
          {/* Tab shortcuts */}
          <div>
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Tab Navigation</p>
            <div className="grid grid-cols-2 gap-1.5">
              {tabShortcuts.map(s => (
                <div key={s.key} className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 rounded-lg px-2.5 py-1.5">
                  <span className="text-xs text-slate-600 dark:text-slate-300">{s.desc}</span>
                  <kbd className="text-[10px] font-mono font-semibold text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)] bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10 border border-[var(--pro-azure-100)] dark:border-[var(--pro-azure)]/20 px-1.5 py-0.5 rounded">{s.key}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
          <p className="text-[10px] text-slate-400 dark:text-slate-500 text-center">Shortcuts are disabled when an input is focused</p>
        </div>
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// Tab configuration
// -----------------------------------------------------------------------------

interface TabConfig {
  id: ViewMode;
  label: string;
  icon: React.ReactNode;
  description: string;
  badge?: string;
  badgeColor?: string;
}

export const TABS: TabConfig[] = [
  { id: 'by-role',   label: 'By Role',   icon: <User className="w-3.5 h-3.5" />,         description: 'Permissions per role with risk scoring' },
  { id: 'matrix',    label: 'Matrix',    icon: <Grid3x3 className="w-3.5 h-3.5" />,       description: 'Full permission matrix with heatmap' },
  { id: 'diff',      label: 'Diff',      icon: <GitCompare className="w-3.5 h-3.5" />,    description: 'Compare permissions between roles' },
  { id: 'groups',    label: 'Groups',    icon: <Layers className="w-3.5 h-3.5" />,        description: 'Role groups and hierarchy' },
  { id: 'coverage',  label: 'Coverage',  icon: <Activity className="w-3.5 h-3.5" />,      description: 'Permission coverage across all roles' },
  { id: 'routes',    label: 'Routes',    icon: <Route className="w-3.5 h-3.5" />,         description: 'Route policy and access control' },
  { id: 'ifrs',      label: 'IFRS',      icon: <Scale className="w-3.5 h-3.5" />,         description: 'IFRS & Banking compliance matrix' },
   { id: 'ovds', label: 'Role Guide', icon: <BookOpen className="w-3.5 h-3.5" />,     description: 'Comprehensive role reference guide' },
  { id: 'risk',      label: 'Risk',      icon: <Gauge className="w-3.5 h-3.5" />,         description: 'Enterprise risk scoring dashboard', badge: 'NEW', badgeColor: 'bg-rose-500/20 text-rose-300' },
  { id: 'sod',       label: 'SoD',       icon: <Scale className="w-3.5 h-3.5" />,         description: 'Segregation of Duties conflict detector', badge: 'NEW', badgeColor: 'bg-amber-500/20 text-amber-300' },
  { id: 'simulate',  label: 'Simulate',  icon: <FlaskConical className="w-3.5 h-3.5" />,  description: 'Role simulation explorer', badge: 'NEW', badgeColor: 'bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure)] dark:text-green-300' },
  { id: 'audit',     label: 'Audit',     icon: <History className="w-3.5 h-3.5" />,       description: 'Audit intelligence — events, regulations, retention', badge: 'NEW', badgeColor: 'bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure)] dark:text-green-300' },
  { id: 'policy',    label: 'Policy',    icon: <FileText className="w-3.5 h-3.5" />,      description: 'Policy export, deep role comparison, sensitive route analysis', badge: 'NEW', badgeColor: 'bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure)] dark:text-green-300' },
  { id: 'smart-rules', label: 'Smart Rules', icon: <Zap className="w-3.5 h-3.5" />,      description: 'Context-aware RBAC: amount limits, status checks, and multi-tenant isolation', badge: 'SMART', badgeColor: 'bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure)] dark:text-green-300' },
  { id: 'app-access', label: 'App Access', icon: <Package className="w-3.5 h-3.5" />,   description: 'App access control per role', badge: 'NEW', badgeColor: 'bg-violet-500/20 text-violet-300' },
  { id: 'overrides',  label: 'Overrides',  icon: <Shield className="w-3.5 h-3.5" />,    description: 'Per-company role permission overrides (GRANT / DENY)', badge: 'LIVE', badgeColor: 'bg-amber-500/20 text-amber-600 dark:text-amber-300' },
  { id: 'custom-roles', label: 'Custom Roles', icon: <Users className="w-3.5 h-3.5" />,   description: 'CRUD for company-specific database-backed roles', badge: 'CRUD', badgeColor: 'bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure)] dark:text-green-300' },
  { id: 'permissions',  label: 'Permissions',  icon: <Lock className="w-3.5 h-3.5" />,     description: 'CRUD for granular permissions and categories', badge: 'CRUD', badgeColor: 'bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure)] dark:text-green-300' },
  { id: 'security-policy', label: 'Security Policy', icon: <ShieldCheck className="w-3.5 h-3.5" />, description: 'Per-tenant ABAC policy: IP whitelist, time-window, MFA enforcement', badge: 'ABAC', badgeColor: 'bg-rose-500/20 text-rose-600 dark:text-rose-300' },
];

// -----------------------------------------------------------------------------
// App Access View
// -----------------------------------------------------------------------------

export function AppAccessView() {
  const [apps, setApps] = useState<Array<{ id: string; name: string; slug: string; category: string }>>([]);
  const [roleAccess, setRoleAccess] = useState<Record<string, Record<string, string>>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get('/app-access/roles')
      .then((res: any) => {
        const data = res.data ?? [];
        const mapped = data.reduce((acc: Record<string, Record<string, string>>, item: any) => {
          if (!acc[item.role]) acc[item.role] = {};
          acc[item.role][item.appId] = item.accessLevel;
          return acc;
        }, {});
        setRoleAccess(mapped);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    api.get('/app-access/apps')
      .then((res: any) => setApps(res.data ?? []))
      .catch(() => {});
  }, []);

  const ACCESS_LEVELS = [
    { value: 'NONE', label: 'None', color: 'bg-slate-100 text-slate-500' },
    { value: 'READ', label: 'Read', color: 'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)]' },
    { value: 'WRITE', label: 'Write', color: 'bg-amber-50 text-amber-700' },
    { value: 'ADMIN', label: 'Admin', color: 'bg-rose-50 text-rose-700' },
  ];

  const handleRoleAppChange = async (role: string, appId: string, accessLevel: string) => {
    try {
      await api.post('/app-access/roles', { role, appId, accessLevel });
      setRoleAccess(prev => ({
        ...prev,
        [role]: { ...prev[role], [appId]: accessLevel },
      }));
      toast.success('Updated');
    } catch {
      toast.error('Failed');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/5 rounded-xl border border-[var(--pro-azure-100)] dark:border-[var(--pro-azure)]/20 p-4">
        <h3 className="text-sm font-semibold text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)] mb-1 flex items-center gap-2">
          <Package className="w-4 h-4" />
          Role → App Access Matrix
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">Configure which apps each role can access. Super-admins bypass all checks.</p>
      </div>
      {loading ? (
        <div className="flex items-center justify-center py-16 gap-3 text-slate-500 text-sm">
          <RefreshCw className="w-4 h-4 animate-spin" />
          Loading app access data…
        </div>
      ) : apps.length === 0 ? (
        <div className="text-center py-12 bg-slate-50 dark:bg-slate-800/30 rounded-xl border border-slate-200 dark:border-slate-700">
          <Package className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm text-slate-500">No apps configured yet.</p>
          <p className="text-xs text-slate-400 mt-1">Apps installed via the App Store will appear here.</p>
        </div>
      ) : (
        <div className="overflow-auto rounded-xl border border-slate-200/80 dark:border-slate-700/50">
          <table className="text-xs w-full border-collapse">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/80">
                <th className="sticky left-0 z-10 bg-slate-100 dark:bg-slate-800 text-left px-3 py-2 text-slate-500 dark:text-slate-400 font-medium border-b border-r border-slate-200 dark:border-slate-700 min-w-[140px]">
                  Role
                </th>
                {apps.map(app => (
                  <th key={app.id} className="px-2 py-2 text-center border-b border-slate-200 dark:border-slate-700 min-w-[100px]">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-slate-600 dark:text-slate-300 font-medium text-[10px]">{app.name}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ALL_ROLES.sort((a, b) => ROLE_HIERARCHY[b] - ROLE_HIERARCHY[a]).map((role, ri) => (
                <tr key={role} className={`${ri % 2 === 0 ? 'bg-slate-50/60 dark:bg-slate-900/30' : 'bg-slate-50/80 dark:bg-slate-800/20'}`}>
                  <td className="sticky left-0 z-10 bg-inherit px-3 py-1.5 border-r border-slate-200/80 dark:border-slate-700/50 font-medium text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${ROLE_METADATA[role].color.dot}`} />
                      {ROLE_METADATA[role].label}
                    </div>
                  </td>
                  {apps.map(app => {
                    const currentLevel = roleAccess[role]?.[app.id] ?? 'NONE';
                    const levelInfo = ACCESS_LEVELS.find(l => l.value === currentLevel);
                    return (
                      <td key={app.id} className={`text-center py-1.5 px-1 ${levelInfo?.color ?? 'bg-slate-100/30'}`}>
                        <select
                          value={currentLevel}
                          onChange={e => handleRoleAppChange(role, app.id, e.target.value)}
                          className="text-[10px] bg-transparent border-0 rounded px-1 py-0.5 text-center w-full cursor-pointer"
                        >
                          {ACCESS_LEVELS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
                        </select>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Overrides View — per-company role permission override matrix
// (migrated from the former /settings/advanced-access-controls page)
// -----------------------------------------------------------------------------

const OVERRIDE_ACCESS_OPTIONS: { value: 'GRANT' | 'DENY'; label: string }[] = [
  { value: 'GRANT', label: 'Grant' },
  { value: 'DENY',  label: 'Deny'  },
];

export function OverridesView() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const companyId = useCompanyId();
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedDomain, setExpandedDomain] = useState<string | null>(null);

  const catalog = useMemo(() => permissionCatalog(), []);

  const filteredCatalog = useMemo(() => {
    if (!searchTerm.trim()) return catalog;
    const term = searchTerm.toLowerCase();
    return catalog.filter((domain) => {
      if (domain.key.toLowerCase().includes(term)) return true;
      return [
        ...domain.permissions.view,
        ...domain.permissions.create,
        ...domain.permissions.edit,
        ...domain.permissions.delete,
        ...domain.permissions.approve,
      ].some((p) => p.toLowerCase().includes(term));
    });
  }, [catalog, searchTerm]);

  useEffect(() => {
    if (expandedDomain === null && filteredCatalog.length > 0) {
      setExpandedDomain(filteredCatalog[0].key);
    }
  }, [expandedDomain, filteredCatalog]);

  const {
    data: overrides,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['app-access', 'overrides', companyId],
    queryFn: () => advancedAccessApi.getOverrides(companyId || undefined),
    enabled: !!companyId,
    staleTime: 30_000,
  });

  const resetMutation = useMutation({
    mutationFn: () => advancedAccessApi.saveOverrides([], companyId || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['app-access', 'overrides', companyId] });
      toast.success(t('advancedAccess.resetComplete', 'All overrides cleared'));
    },
    onError: (err: any) => {
      toast.error(err?.message ?? t('advancedAccess.errors.resetFailed', 'Reset failed'));
    },
  });

  const safeOverrides: RolePermissionOverrideDTO[] = (Array.isArray(overrides) ? overrides : []).filter(
    (o): o is RolePermissionOverrideDTO =>
      o !== null &&
      typeof o === 'object' &&
      typeof o.role === 'string' &&
      typeof o.permission === 'string' &&
      (o.access === 'GRANT' || o.access === 'DENY'),
  );

  const overrideMap = useMemo(() => {
    const map = new Map<string, 'GRANT' | 'DENY'>();
    for (const o of safeOverrides) map.set(`${o.role}:${o.permission}`, o.access);
    return map;
  }, [safeOverrides]);

  const getOverride = (role: string, permission: string) =>
    overrideMap.get(`${role}:${permission}`) ?? null;

  const setOverride = async (role: string, permission: string, access: 'GRANT' | 'DENY') => {
    const newAccess = getOverride(role, permission) === access ? null : access;
    const current = [...safeOverrides];
    const idx = current.findIndex((o) => o.role === role && o.permission === permission);
    if (newAccess === null) {
      if (idx >= 0) current.splice(idx, 1);
    } else {
      if (idx >= 0) current[idx].access = newAccess;
      else current.push({ role, permission, access: newAccess });
    }
    try {
      await advancedAccessApi.saveOverrides(current, companyId || undefined);
      queryClient.setQueryData(['app-access', 'overrides', companyId], current);
      toast.success(t('advancedAccess.overrideSaved', 'Override saved'));
    } catch (err: any) {
      toast.error(err?.message ?? t('advancedAccess.errors.saveFailed', 'Save failed'));
    }
  };

  const handleReset = () => {
    if (!confirm(t('advancedAccess.resetConfirm', 'Clear all overrides? This cannot be undone.'))) return;
    resetMutation.mutate();
  };

  if (!companyId) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-slate-500 gap-2">
        <AlertCircle className="h-5 w-5 text-amber-500" />
        No company selected. Select a company to manage overrides.
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 gap-2 text-sm text-slate-500">
        <RefreshCw className="h-4 w-4 animate-spin" /> Loading overrides…
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center py-12 gap-2 text-sm text-rose-500">
        <AlertCircle className="h-5 w-5" /> Failed to load overrides.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Shield className="w-4 h-4 text-amber-500" />
            Role Permission Overrides
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            GRANT or DENY specific permissions per role for this company. Overrides layer on top of base role permissions.
            SPURADMIN / SUPERADMIN are never restricted by DENY overrides.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => refetch()}
            disabled={isLoading}
            className="px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 text-slate-600 dark:text-slate-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={handleReset}
            disabled={safeOverrides.length === 0 || resetMutation.isPending}
            className="px-3 py-1.5 text-xs border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center gap-1.5 disabled:opacity-40"
          >
            <X className="h-3.5 w-3.5" />
            Reset All
          </button>
        </div>
      </div>

      {/* Active override count */}
      <div className="text-xs text-slate-500 dark:text-slate-400">
        {safeOverrides.length} active override{safeOverrides.length !== 1 ? 's' : ''}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
        <input
          type="text"
          placeholder="Search domains or permissions…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-9 pr-4 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg w-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--pro-azure)]/30"
        />
      </div>

      {/* Domain accordion */}
      <div className="space-y-2">
        {filteredCatalog.map((domain) => (
          <div key={domain.key} className="border border-slate-200/80 dark:border-slate-700/50 rounded-xl overflow-hidden">
            <button
              onClick={() => setExpandedDomain(expandedDomain === domain.key ? null : domain.key)}
              className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              <span>{domain.key}</span>
              {expandedDomain === domain.key
                ? <ChevronDown className="h-4 w-4 text-slate-400" />
                : <ChevronRight className="h-4 w-4 text-slate-400" />}
            </button>

            {expandedDomain === domain.key && (
              <div className="border-t border-slate-200/80 dark:border-slate-700/50 overflow-x-auto">
                <table className="text-xs w-full border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 dark:bg-slate-800/50">
                      <th className="text-left px-4 py-2 text-slate-500 dark:text-slate-400 font-medium min-w-[200px]">Permission</th>
                      {ALL_ROLES.map((role) => (
                        <th key={role} className="text-center px-2 py-2 text-slate-500 dark:text-slate-400 font-medium min-w-[80px]">
                          {ROLE_METADATA[role]?.label ?? role}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from(new Set([
                      ...domain.permissions.view,
                      ...domain.permissions.create,
                      ...domain.permissions.edit,
                      ...domain.permissions.delete,
                      ...domain.permissions.approve,
                    ])).map((perm, pi) => (
                      <tr key={perm} className={pi % 2 === 0 ? 'bg-white dark:bg-slate-900/20' : 'bg-slate-50/60 dark:bg-slate-800/20'}>
                        <td className="px-4 py-1.5 font-mono text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/50">{perm}</td>
                        {ALL_ROLES.map((role) => {
                          const current = getOverride(role, perm);
                          return (
                            <td key={role} className="text-center py-1.5 px-1">
                              {current ? (
                                <button
                                  onClick={() => setOverride(role, perm, current)}
                                  title={`Clear ${current} override`}
                                  className={`inline-flex items-center justify-center w-6 h-6 rounded ${
                                    current === 'GRANT'
                                      ? 'bg-[var(--pro-azure-50)]0/10 text-[var(--pro-azure)] hover:bg-[var(--pro-azure-dark)]/20'
                                      : 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20'
                                  }`}
                                >
                                  {current === 'GRANT' ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                                </button>
                              ) : (
                                <div className="inline-flex gap-0.5">
                                  {OVERRIDE_ACCESS_OPTIONS.map((opt) => (
                                    <button
                                      key={opt.value}
                                      onClick={() => setOverride(role, perm, opt.value)}
                                      title={`${opt.label} ${perm} for ${role}`}
                                      className={`inline-flex items-center justify-center w-5 h-5 rounded opacity-30 hover:opacity-100 transition-opacity ${
                                        opt.value === 'GRANT'
                                          ? 'text-[var(--pro-azure)] hover:bg-[var(--pro-azure-dark)]/10'
                                          : 'text-rose-500 hover:bg-rose-500/10'
                                      }`}
                                    >
                                      {opt.value === 'GRANT' ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}

        {filteredCatalog.length === 0 && (
          <div className="text-center py-10 text-sm text-slate-400">
            No domains match "{searchTerm}".
          </div>
        )}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Database-backed RBAC CRUD Views
// -----------------------------------------------------------------------------

export type DbPermission = {
  id: string;
  name: string;
  description?: string | null;
  category?: string | null;
  isActive: boolean;
  companyId?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type DbRole = {
  id: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  isSystem: boolean;
  apiAccess: boolean;
  companyId?: string | null;
  createdAt?: string;
  updatedAt?: string;
  permissions: DbPermission[];
  customUsersCount?: number;
};

export function useCompanyId(): string | undefined {
  try {
    const cid = localStorage.getItem('selectedCompanyId');
    return cid ?? undefined;
  } catch { return undefined; }
}

export const PERMISSION_CATEGORIES = [
  'system', 'hr', 'payroll', 'ovds', 'tax', 'banking', 'audit',
  'ifrs', 'inventory', 'crm', 'invoice', 'compliance', 'other',
];

// ---------------------------------------------------------------------------
// SecurityPolicyPanel — per-tenant ABAC configuration
// ---------------------------------------------------------------------------

export const COMMON_TIMEZONES = [
  'Africa/Addis_Ababa', 'Africa/Nairobi', 'Africa/Cairo',
  'Europe/London', 'Europe/Paris', 'Asia/Dubai',
  'America/New_York', 'America/Los_Angeles', 'UTC',
];

/** The default sensitive permissions mirrored from access-policy.service.ts */
export const DEFAULT_SENSITIVE_PERMS = [
  'fund_transfers:approve',
  'payroll:approve',
  'payroll:admin',
  'users:delete',
  'vat:file',
  'companies:delete',
  'role_permissions:write',
  'system:deploy',
  'banking:kyc:approve',
  'banking:aml:flag',
  'period_close:write',
  'audit_logs:write',
  'external_audit:certify',
  'ifrs10:consolidation:approve',
];

/** Validate an IPv4, IPv4 CIDR, or simple IPv6 address string. Returns an error message or null. */
export function validateIpOrCidr(value: string): string | null {
  const v = value.trim();
  if (!v) return 'Enter an IP or CIDR block.';
  // CIDR
  if (v.includes('/')) {
    const [ip, bits] = v.split('/');
    const prefixLen = parseInt(bits ?? '', 10);
    if (isNaN(prefixLen) || prefixLen < 0 || prefixLen > 32) return 'CIDR prefix must be 0–32.';
    const octets = (ip ?? '').split('.');
    if (octets.length !== 4 || octets.some(o => isNaN(+o) || +o < 0 || +o > 255))
      return 'Invalid IPv4 address in CIDR.';
    return null;
  }
  // IPv4
  const octets = v.split('.');
  if (octets.length === 4 && octets.every(o => !isNaN(+o) && +o >= 0 && +o <= 255)) return null;
  // Allow basic IPv6 (contains colon)
  if (v.includes(':')) return null;
  return 'Not a valid IP address or CIDR block.';
}

/** Pill toggle switch */
export function Toggle({ checked, onChange, disabled, colorClass = 'bg-[var(--pro-azure-50)]0' }: {
  checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; colorClass?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent
        transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pro-azure)]
        disabled:opacity-40 disabled:cursor-not-allowed
        ${checked ? colorClass : 'bg-slate-300 dark:bg-slate-600'}`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm
          transform transition-transform duration-200
          ${checked ? 'translate-x-4' : 'translate-x-0'}`}
      />
    </button>
  );
}

/** Compute a 0–100 policy strength score based on active controls */
export function calcPolicyScore(ipList: string[], hoursOn: boolean, mfaOn: boolean, extraPerms: string[]): number {
  let score = 0;
  if (ipList.length > 0)   score += 35; // IP restriction: biggest impact
  if (hoursOn)             score += 25; // time-window
  if (mfaOn)               score += 30; // MFA
  if (extraPerms.length > 0) score += 10; // extended sensitive perms coverage
  return Math.min(100, score);
}

