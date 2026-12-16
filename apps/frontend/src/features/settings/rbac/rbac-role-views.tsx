/* eslint-disable */
// Extracted from RolePermissions.tsx
// Exports: ByRoleView, MatrixView, DiffView, GroupView, CoverageView, RoutesView

import { useEffect, useMemo, useState } from 'react';
import { PERMISSION_GROUPS, ROLE_GROUPS, ROLE_HIERARCHY, ROLE_METADATA, SENSITIVE_ROUTES, rbac } from '../../../rbac';
import type { AppRole, Permission } from '../../../rbac';
import { calcRiskScore, exportCSV, isSensitivePerm, riskBg, riskColor, riskLabel } from './rbac-data';
import { MfaBadge, PermChip, RiskBadge } from './rbac-badges';
import { ArrowRight, Check, CheckCheck, CheckCircle2, ChevronDown, ChevronRight, Copy, Download, Fingerprint, GitCompare, Layers, Search, Star, X } from 'lucide-react';
import { ALL_ROLES, ROLE_PERMISSIONS, ROUTE_POLICY } from './rbac-data';
export function ByRoleView() {
  const [selectedRole, setSelectedRole] = useState<AppRole>('ADMIN');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [copied, setCopied] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  const perms = useMemo(() => rbac.permissionsFor(selectedRole), [selectedRole]);
  const riskScore = useMemo(() => calcRiskScore(selectedRole), [selectedRole]);

  const filteredPerms = useMemo(() => {
    return perms.filter(p => p.toLowerCase().includes(search.toLowerCase()));
  }, [perms, search]);

  const grouped = useMemo(() => {
    const result: Record<string, Permission[]> = {};
    const assigned = new Set<Permission>();
    for (const [gKey, gVal] of Object.entries(PERMISSION_GROUPS)) {
      const matched = filteredPerms.filter(p => gVal.permissions.includes(p));
      if (matched.length > 0) {
        result[gKey] = matched;
        matched.forEach(p => assigned.add(p));
      }
    }
    const ungrouped = filteredPerms.filter(p => !assigned.has(p));
    if (ungrouped.length > 0) result['_other'] = ungrouped;
    return result;
  }, [filteredPerms]);

  // Init expand all groups on first load
  useEffect(() => {
    setExpandedGroups(new Set(Object.keys(grouped)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRole]);

  const meta = ROLE_METADATA[selectedRole];

  const handleCopy = () => {
    const lines = [`Role: ${selectedRole}`, `Permissions (${perms.length}):`, ...perms];
    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleExport = () => {
    const rows = [['Role', 'Label', 'Domain', 'Permission', 'Risk Level', 'Critical']];
    Object.entries(grouped).forEach(([gKey, gPerms]) => {
      const label = gKey === '_other' ? 'Other' : (PERMISSION_GROUPS[gKey]?.label ?? gKey);
      gPerms.forEach(p => rows.push([
        selectedRole, meta.label, label, p,
        p.includes(':delete') || p.includes(':approve') || p.includes(':admin') ? 'admin' :
        p.includes(':write') || p.includes(':generate') || p.includes(':file') ? 'write' : 'read',
        isSensitivePerm(p) ? 'yes' : 'no',
      ]));
    });
    exportCSV(`role-${selectedRole.toLowerCase()}-permissions.csv`, rows);
  };

  const toggleGroup = (gKey: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(gKey)) next.delete(gKey);
      else next.add(gKey);
      return next;
    });
  };

  // Domain coverage bars for selected role
  const domainCoverage = useMemo(() => {
    return Object.entries(PERMISSION_GROUPS).map(([key, group]) => {
      const granted = group.permissions.filter(p => rbac.can(selectedRole, p));
      const pct = group.permissions.length > 0 ? Math.round((granted.length / group.permissions.length) * 100) : 0;
      const hasAdmin = granted.some(p => p.includes(':delete') || p.includes(':approve') || p.includes(':admin'));
      const hasWrite = granted.some(p => p.includes(':write') || p.includes(':generate') || p.includes(':file'));
      return { key, label: group.label, total: group.permissions.length, granted: granted.length, pct, hasAdmin, hasWrite };
    }).filter(d => d.granted > 0).sort((a, b) => b.pct - a.pct);
  }, [selectedRole]);

  return (
    <div className="flex gap-5 h-full">
      {/* Role list */}
      <div className="w-56 shrink-0 space-y-1">
        <div className="mb-3">
          <select
            value={groupFilter}
            onChange={e => setGroupFilter(e.target.value)}
            className="w-full text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-700 dark:text-slate-300 focus:outline-none focus:border-[var(--pro-azure)]"
          >
            <option value="all">All Groups</option>
            {Object.entries(ROLE_GROUPS).map(([k, g]) => (
              <option key={k} value={k}>{g.label}</option>
            ))}
          </select>
        </div>
        {ALL_ROLES
          .filter(r => groupFilter === 'all' || ROLE_GROUPS[groupFilter]?.roles.includes(r))
          .sort((a, b) => ROLE_HIERARCHY[b] - ROLE_HIERARCHY[a])
          .map(role => {
            const score = calcRiskScore(role);
            const m = ROLE_METADATA[role];
            return (
              <button
                key={role}
                onClick={() => { setSelectedRole(role); setSearch(''); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-all ${
                  selectedRole === role
                    ? 'bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10 border border-[var(--pro-azure-100)] dark:border-[var(--pro-azure)]/30 text-[var(--pro-azure-dark)] dark:text-green-300'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${m.color.dot}`} />
                  <span className="text-xs font-medium truncate">{m.label}</span>
                </div>
                <RiskBadge score={score} />
              </button>
            );
          })}
      </div>

      {/* Permission detail */}
      <div className="flex-1 min-w-0 space-y-3">
        {/* Role header card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2.5 mb-1 flex-wrap">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{meta.label}</h2>
                <RiskBadge score={riskScore} />
                <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${riskBg(riskScore)} ${riskColor(riskScore)}`}>
                  {riskLabel(riskScore)}
                </span>
                <span className="text-xs font-mono bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded">{selectedRole}</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">{meta.description}</p>

              {/* Domain coverage bars */}
              {domainCoverage.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {domainCoverage.slice(0, 6).map(d => (
                    <div key={d.key} className="flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate capitalize">{d.label}</span>
                          <span className={`text-[9px] font-bold ml-1 shrink-0 ${d.hasAdmin ? 'text-rose-500' : d.hasWrite ? 'text-amber-500' : 'text-[var(--pro-azure)]'}`}>{d.pct}%</span>
                        </div>
                        <div className="h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div
                            className={`h-1 rounded-full ${d.hasAdmin ? 'bg-rose-500' : d.hasWrite ? 'bg-amber-500' : 'bg-[var(--pro-azure-50)]0'}`}
                            style={{ width: `${d.pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <div className="text-right">
                <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">{perms.length}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">permissions</div>
                <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">H-weight: {ROLE_HIERARCHY[selectedRole]}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button onClick={handleCopy} title="Copy permissions list"
                  className="flex items-center gap-1 px-2 py-1 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 text-xs rounded-lg transition-colors">
                  {copied ? <CheckCheck className="w-3 h-3 text-[var(--pro-azure)]" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button onClick={handleExport} title="Export as CSV"
                  className="flex items-center gap-1 px-2 py-1 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 text-xs rounded-lg transition-colors">
                  <Download className="w-3 h-3" />
                  CSV
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter permissions…"
            className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300 placeholder-slate-400 focus:outline-none focus:border-[var(--pro-azure)] dark:focus:border-[var(--pro-azure)]"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Permission groups */}
        <div className="space-y-2">
          {Object.entries(grouped).map(([gKey, gPerms]) => {
            const label = gKey === '_other' ? 'Other' : (PERMISSION_GROUPS[gKey]?.label ?? gKey);
            const isOpen = expandedGroups.has(gKey);
            const totalInGroup = gKey === '_other' ? gPerms.length : (PERMISSION_GROUPS[gKey]?.permissions.length ?? gPerms.length);
            const coveragePct = totalInGroup > 0 ? Math.round((gPerms.length / totalInGroup) * 100) : 100;
            return (
              <div key={gKey} className="bg-white dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700/50 overflow-hidden">
                <button
                  onClick={() => toggleGroup(gKey)}
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                    <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">{label}</h3>
                  </div>
                  <div className="flex items-center gap-3">
                    {/* coverage mini bar */}
                    <div className="flex items-center gap-1.5 hidden sm:flex">
                      <div className="w-16 h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-1 rounded-full bg-[var(--pro-azure-50)]0" style={{ width: `${coveragePct}%` }} />
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">{coveragePct}%</span>
                    </div>
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-mono">{gPerms.length} perms</span>
                  </div>
                </button>
                {isOpen && (
                  <div className="px-4 pb-3 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {gPerms.map(p => (
                        <PermChip key={`${gKey}-${p}`} perm={p} showMfa={isSensitivePerm(p)} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {Object.keys(grouped).length === 0 && (
            <div className="text-center py-10 text-slate-500 text-sm bg-slate-50 dark:bg-slate-800/30 rounded-xl border border-slate-200 dark:border-slate-700">
              No permissions match your filter.
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-700">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-rose-500/20 border border-rose-500/30 inline-block" /> Admin/Delete/Approve</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-500/20 border border-amber-500/30 inline-block" /> Write/Generate/File</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-[var(--pro-azure-50)]0/10 border border-[var(--pro-azure)]/20 inline-block" /> Read</span>
          <span className="flex items-center gap-1"><Star className="w-3 h-3 text-yellow-400" /> Critical</span>
          <MfaBadge /> Requires MFA
        </div>
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// Matrix View
// -----------------------------------------------------------------------------

export function MatrixView() {
  const [sensitiveOnly, setSensitiveOnly] = useState(false);
  const [domainFilter, setDomainFilter] = useState<string>('all');

  const domains = useMemo(() => Object.keys(PERMISSION_GROUPS), []);
  const roles = useMemo(() => ALL_ROLES.sort((a, b) => ROLE_HIERARCHY[b] - ROLE_HIERARCHY[a]), []);

  const displayPerms = useMemo(() => {
    let perms: Permission[] = [];
    if (domainFilter === 'all') {
      perms = Object.values(PERMISSION_GROUPS).flatMap(g => g.permissions);
    } else {
      perms = PERMISSION_GROUPS[domainFilter]?.permissions ?? [];
    }
    if (sensitiveOnly) perms = perms.filter(p => isSensitivePerm(p));
    return perms;
  }, [domainFilter, sensitiveOnly]);

  function cellClass(role: AppRole, perm: Permission): string {
    if (!rbac.can(role, perm)) return 'bg-slate-100/30 dark:bg-slate-800/30 text-slate-700';
    if (perm.includes(':delete') || perm.includes(':approve') || perm.includes(':admin') ||
        perm.includes(':deploy') || perm.includes(':certify') || perm.includes(':flag')) {
      return 'bg-rose-500/20 text-rose-300';
    }
    if (perm.includes(':write') || perm.includes(':generate') || perm.includes(':file') ||
        perm.includes(':calculate') || perm.includes(':submit')) {
      return 'bg-amber-500/15 text-amber-300';
    }
    return 'bg-[var(--pro-azure-50)]0/10 text-[var(--pro-azure)] dark:text-green-300';
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <select
          value={domainFilter}
          onChange={e => setDomainFilter(e.target.value)}
          className="text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 text-slate-600 dark:text-slate-300"
        >
          <option value="all">All Domains</option>
          {domains.map(d => (
            <option key={d} value={d}>{PERMISSION_GROUPS[d].label}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 cursor-pointer">
          <input
            type="checkbox"
            checked={sensitiveOnly}
            onChange={e => setSensitiveOnly(e.target.checked)}
            className="rounded border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-[var(--pro-azure)]"
          />
          <Star className="w-3 h-3 text-yellow-400" />
          Sensitive permissions only
        </label>
        <div className="flex items-center gap-3 ml-auto text-xs text-slate-500">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-rose-500/20 inline-block" /> Admin</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-500/15 inline-block" /> Write</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-[var(--pro-azure-50)]0/10 inline-block" /> Read</span>
          <button
            onClick={() => {
              const header = ['Permission', 'Critical', ...roles.map(r => ROLE_METADATA[r].label)];
              const dataRows = displayPerms.map(p => [
                p, isSensitivePerm(p) ? 'yes' : 'no',
                ...roles.map(r => rbac.can(r, p) ? 'yes' : 'no'),
              ]);
              exportCSV('permission-matrix.csv', [header, ...dataRows]);
            }}
            className="flex items-center gap-1 px-2 py-1 bg-slate-200 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 rounded-lg transition-colors"
          >
            <Download className="w-3 h-3" /> Export
          </button>
        </div>
      </div>
      <div className="overflow-auto rounded-xl border border-slate-200/80 dark:border-slate-700/50">
        <table className="text-xs w-full border-collapse">
          <thead>
            <tr className="bg-slate-100/80 dark:bg-slate-800/80">
              <th className="sticky left-0 z-10 bg-slate-100 dark:bg-slate-800 text-left px-3 py-2 text-slate-500 dark:text-slate-400 font-medium border-b border-r border-slate-200 dark:border-slate-700 min-w-[180px]">
                Permission
              </th>
              {roles.map(role => (
                <th key={role} className="px-2 py-2 text-center border-b border-slate-200 dark:border-slate-700 min-w-[80px]">
                  <div className="flex flex-col items-center gap-1">
                    <span className={`w-2 h-2 rounded-full ${ROLE_METADATA[role].color.dot}`} />
                    <span className="text-slate-600 dark:text-slate-300 font-medium" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontSize: '10px' }}>
                      {ROLE_METADATA[role].label}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayPerms.map((perm, i) => (
              <tr key={perm} className={i % 2 === 0 ? 'bg-slate-50/60 dark:bg-slate-900/30' : 'bg-slate-50/80 dark:bg-slate-800/20'}>
                <td className="sticky left-0 z-10 bg-inherit px-3 py-1.5 border-r border-slate-200/80 dark:border-slate-700/50 font-mono text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-1">
                    {isSensitivePerm(perm) && <Star className="w-2.5 h-2.5 text-yellow-400 shrink-0" />}
                    {perm}
                  </div>
                </td>
                {roles.map(role => (
                  <td key={role} className={`text-center py-1.5 px-1 ${cellClass(role, perm)}`}>
                    {rbac.can(role, perm) ? (
                      <Check className="w-3 h-3 mx-auto" />
                    ) : (
                      <span className="text-slate-700">—</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {displayPerms.length === 0 && (
        <div className="text-center py-12 text-slate-500 text-sm">No permissions to display.</div>
      )}
    </div>
  );
}


// -----------------------------------------------------------------------------
// Diff View
// -----------------------------------------------------------------------------

export function DiffView() {
  const [baseRole, setBaseRole] = useState<AppRole>('ACCOUNTING');
  const [targetRole, setTargetRole] = useState<AppRole>('OVDS');

  // permissions in targetRole but not in baseRole
  const added = useMemo(() => {
    const base = new Set(rbac.permissionsFor(baseRole));
    return rbac.permissionsFor(targetRole).filter(p => !base.has(p));
  }, [baseRole, targetRole]);
  // permissions in baseRole but not in targetRole
  const removed = useMemo(() => {
    const target = new Set(rbac.permissionsFor(targetRole));
    return rbac.permissionsFor(baseRole).filter(p => !target.has(p));
  }, [baseRole, targetRole]);
  // permissions in both
  const shared = useMemo(() => {
    const target = new Set(rbac.permissionsFor(targetRole));
    return rbac.permissionsFor(baseRole).filter(p => target.has(p));
  }, [baseRole, targetRole]);

  const handleExport = () => {
    const rows = [['Type', 'Permission', 'Critical']];
    added.forEach(p => rows.push(['added', p, isSensitivePerm(p) ? 'yes' : 'no']));
    removed.forEach(p => rows.push(['removed', p, isSensitivePerm(p) ? 'yes' : 'no']));
    shared.forEach(p => rows.push(['shared', p, isSensitivePerm(p) ? 'yes' : 'no']));
    exportCSV(`diff-${baseRole}-vs-${targetRole}.csv`, rows);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-500 dark:text-slate-400">Base Role</label>
          <select value={baseRole} onChange={e => setBaseRole(e.target.value as AppRole)}
            className="text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 text-slate-600 dark:text-slate-300">
            {ALL_ROLES.map(r => <option key={r} value={r}>{ROLE_METADATA[r].label}</option>)}
          </select>
        </div>
        <ArrowRight className="w-4 h-4 text-slate-500" />
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-500 dark:text-slate-400">Compare With</label>
          <select value={targetRole} onChange={e => setTargetRole(e.target.value as AppRole)}
            className="text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 text-slate-600 dark:text-slate-300">
            {ALL_ROLES.map(r => <option key={r} value={r}>{ROLE_METADATA[r].label}</option>)}
          </select>
        </div>
        <button onClick={handleExport}
          className="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 text-xs rounded-lg transition-colors">
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      {/* Stats summary */}
      <div className="ovds-grid-layout cols-3 gap-sm">
        {[
          { label: `Added in ${ROLE_METADATA[targetRole].label}`, count: added.length, color: 'text-[var(--pro-azure-light)]', bg: 'bg-[var(--pro-azure-50)]0/5 border-[var(--pro-azure)]/20' },
          { label: 'Shared', count: shared.length, color: 'text-slate-500 dark:text-slate-400', bg: 'bg-slate-100/50 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/50' },
          { label: `Removed from ${ROLE_METADATA[targetRole].label}`, count: removed.length, color: 'text-rose-400', bg: 'bg-rose-500/5 border-rose-500/20' },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border p-3 text-center ${s.bg}`}>
            <div className={`text-2xl font-bold ${s.color}`}>{s.count}</div>
            <div className="text-xs text-slate-500 mt-0.5 truncate">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="ovds-grid-layout cols-3">
        <div className="bg-[var(--pro-azure-50)]0/5 border border-[var(--pro-azure)]/20 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-[var(--pro-azure-light)]" />
            <h3 className="text-sm font-semibold text-[var(--pro-azure-light)]">Added in {ROLE_METADATA[targetRole].label}</h3>
            <span className="ml-auto text-xs text-[var(--pro-azure)]">{added.length}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {added.map(p => <PermChip key={p} perm={p} />)}
            {added.length === 0 && <span className="ovds-caption">No additional permissions</span>}
          </div>
        </div>

        <div className="bg-slate-100/30 dark:bg-slate-800/30 border border-slate-200/80 dark:border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <GitCompare className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">Shared</h3>
            <span className="ml-auto text-xs text-slate-500">{shared.length}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {shared.map(p => <PermChip key={p} perm={p} />)}
            {shared.length === 0 && <span className="ovds-caption">No shared permissions</span>}
          </div>
        </div>

        <div className="bg-rose-500/5 border border-rose-500/20 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <X className="w-4 h-4 text-rose-400" />
            <h3 className="text-sm font-semibold text-rose-400">Removed from {ROLE_METADATA[targetRole].label}</h3>
            <span className="ml-auto text-xs text-rose-500">{removed.length}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {removed.map(p => <PermChip key={p} perm={p} />)}
            {removed.length === 0 && <span className="ovds-caption">No removed permissions</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Groups View
// -----------------------------------------------------------------------------

export function GroupView() {
  const [expandedRole, setExpandedRole] = React.useState<AppRole | null>(null);

  const ladder = React.useMemo(() =>
    [...ALL_ROLES].sort((a, b) => ROLE_HIERARCHY[b] - ROLE_HIERARCHY[a])
  , []);
  const maxWeight = ROLE_HIERARCHY['SPURADMIN'];

  return (
    <div className="space-y-5">

      {/* Hierarchy Ladder */}
      <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 p-4">
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
          <Layers className="w-3.5 h-3.5 text-[var(--pro-azure-light)]" />
          Role Hierarchy Ladder — click any row to inspect
        </h3>
        <div className="space-y-1.5">
          {ladder.map(role => {
            const meta = ROLE_METADATA[role];
            const weight = ROLE_HIERARCHY[role];
            const pct = Math.round((weight / maxWeight) * 100);
            const score = calcRiskScore(role);
            const barColor = weight >= 150 ? 'bg-rose-500' : weight >= 80 ? 'bg-teal-500' : weight >= 50 ? 'bg-[var(--pro-azure-50)]0' : weight >= 25 ? 'bg-amber-500' : 'bg-slate-500';
            const isOpen = expandedRole === role;
            return (
              <React.Fragment key={role}>
                <button
                  onClick={() => setExpandedRole(isOpen ? null : role)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-all group ${
                    isOpen ? 'bg-[var(--pro-azure-100)] border border-slate-200' : 'hover:bg-slate-100 dark:hover:bg-slate-700/40 border border-transparent'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${meta.color.dot}`} />
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 w-36 text-left truncate">{meta.label}</span>
                  <div className="flex-1 h-2 bg-slate-200/60 dark:bg-slate-700/60 rounded-full overflow-hidden">
                    <div className={`h-2 rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 w-8 text-right shrink-0">{weight}</span>
                  <RiskBadge score={score} />
                  <ChevronRight className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${isOpen ? 'rotate-90 text-[var(--pro-azure-light)]' : 'group-hover:text-slate-500'}`} />
                </button>

                {isOpen && (() => {
                  const domainMap = rbac.domainAccessMap(role);
                  const adminD = Object.entries(domainMap).filter(([,l]) => l === 'admin').map(([d]) => d);
                  const writeD = Object.entries(domainMap).filter(([,l]) => l === 'write').map(([d]) => d);
                  const readD  = Object.entries(domainMap).filter(([,l]) => l === 'read').map(([d]) => d);
                  return (
                    <div className={`mx-3 mb-1 rounded-xl border p-4 bg-slate-100/50 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/50`}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{meta.label}</span>
                        <span className="text-xs text-slate-500 font-mono">{role}</span>
                        <span className="text-xs text-slate-600 ml-auto">{rbac.permissionsFor(role).length} perms · {rbac.groupOf(role)} group</span>
                        <button onClick={() => setExpandedRole(null)} className="text-slate-600 hover:text-slate-500 dark:text-slate-400">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">{meta.description}</p>
                      <div className="ovds-grid-layout cols-3 gap-sm text-xs">
                        <div>
                          <div className="text-[10px] font-bold text-rose-400 uppercase tracking-wider mb-1.5">Admin ({adminD.length})</div>
                          <div className="flex flex-wrap gap-1">
                            {adminD.map(d => <span key={d} className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/20 text-[10px] capitalize">{d.replace(/_/g,' ')}</span>)}
                            {adminD.length === 0 && <span className="text-slate-600 text-[10px]">none</span>}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider mb-1.5">Write ({writeD.length})</div>
                          <div className="flex flex-wrap gap-1">
                            {writeD.map(d => <span key={d} className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/20 text-[10px] capitalize">{d.replace(/_/g,' ')}</span>)}
                            {writeD.length === 0 && <span className="text-slate-600 text-[10px]">none</span>}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-[var(--pro-azure-light)] uppercase tracking-wider mb-1.5">Read ({readD.length})</div>
                          <div className="flex flex-wrap gap-1">
                            {readD.slice(0,8).map(d => <span key={d} className="px-1.5 py-0.5 rounded bg-[var(--pro-azure-50)]0/10 text-[var(--pro-azure)] dark:text-green-300 border border-[var(--pro-azure)]/15 text-[10px] capitalize">{d.replace(/_/g,' ')}</span>)}
                            {readD.length > 8 && <span className="text-slate-500 text-[10px]">+{readD.length - 8} more</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 mt-3 pt-3 border-t border-slate-700/40 text-[10px] text-slate-500">
                        <span>Default route: <span className="font-mono text-slate-500 dark:text-slate-400">{rbac.defaultRoute(role)}</span></span>
                        <span>Aliases: {role}</span>
                      </div>
                    </div>
                  );
                })()}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Group cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {Object.entries(ROLE_GROUPS).map(([key, group]) => (
          <div key={key} className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 p-4">
            <div className="flex items-center gap-2 mb-3">
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${group.color}`}>{group.label}</span>
              <span className="text-xs text-slate-600 ml-auto font-mono text-[10px]">{group.redirect}</span>
            </div>
            <div className="space-y-1.5">
              {(group.roles as AppRole[]).map(role => {
                const meta = ROLE_METADATA[role];
                const score = calcRiskScore(role);
                return (
                  <button
                    key={role}
                    onClick={() => setExpandedRole(expandedRole === role ? null : role)}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-all ${
                      expandedRole === role
                        ? 'bg-[var(--pro-azure-100)] border border-slate-200'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-700/40 border border-transparent'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${meta.color.dot}`} />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">{meta.label}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{rbac.permissionsFor(role).length} perms · H:{ROLE_HIERARCHY[role]}</div>
                    </div>
                    <RiskBadge score={score} />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// Coverage View
// -----------------------------------------------------------------------------

export function CoverageView() {
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<'coverage-asc' | 'coverage-desc' | 'alpha' | 'critical'>('coverage-asc');
  const coverage = useMemo(() => {
    // Build coverage data from ROLE_PERMISSIONS
    const allPerms = Array.from(
      Object.values(ROLE_PERMISSIONS).reduce((acc, perms) => {
        perms.forEach(p => acc.add(p));
        return acc;
      }, new Set<Permission>())
    ).sort();
    return allPerms.map(permission => {
      const grantedTo = ALL_ROLES.filter(r => rbac.can(r, permission));
      const deniedTo = ALL_ROLES.filter(r => !rbac.can(r, permission));
      const coveragePct = Math.round((grantedTo.length / ALL_ROLES.length) * 100);
      return { permission, grantedTo, deniedTo, coveragePct };
    });
  }, []);

  const filtered = useMemo(() =>
    coverage.filter(c => c.permission.toLowerCase().includes(search.toLowerCase()))
  , [coverage, search]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    if (sortMode === 'coverage-asc')  return arr.sort((a, b) => a.coveragePct - b.coveragePct);
    if (sortMode === 'coverage-desc') return arr.sort((a, b) => b.coveragePct - a.coveragePct);
    if (sortMode === 'alpha')         return arr.sort((a, b) => a.permission.localeCompare(b.permission));
    if (sortMode === 'critical')      return arr.sort((a, b) => (isSensitivePerm(b.permission) ? 1 : 0) - (isSensitivePerm(a.permission) ? 1 : 0));
    return arr;
  }, [filtered, sortMode]);

  return (
    <div className="space-y-4">
      <div className="ovds-grid-layout cols-3">
        <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50 p-4 text-center">
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{coverage.length}</div>
          <div className="ovds-caption">Total Permissions</div>
        </div>
        <div className="bg-rose-500/5 rounded-xl border border-rose-500/20 p-4 text-center">
          <div className="text-2xl font-bold text-rose-400">
            {coverage.filter(c => c.coveragePct <= 20).length}
          </div>
          <div className="ovds-caption">Highly Restricted (&le;20%)</div>
        </div>
        <div className="bg-[var(--pro-azure-50)]0/5 rounded-xl border border-[var(--pro-azure)]/20 p-4 text-center">
          <div className="text-2xl font-bold text-[var(--pro-azure-light)]">
            {coverage.filter(c => c.coveragePct >= 80).length}
          </div>
          <div className="ovds-caption">Widely Granted (&ge;80%)</div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search permissions..."
            className="w-full pl-9 pr-4 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-600 dark:text-slate-300 placeholder-slate-500 focus:outline-none focus:border-teal-400" />
        </div>
        <button
          onClick={() => {
            const rows = [['Permission', 'Coverage %', 'Critical', 'Granted To', 'Denied To']];
            sorted.forEach(c => rows.push([c.permission, String(c.coveragePct), isSensitivePerm(c.permission) ? 'yes' : 'no', c.grantedTo.map(r => ROLE_METADATA[r].label).join('; '), c.deniedTo.map(r => ROLE_METADATA[r].label).join('; ')]));
            exportCSV('permission-coverage.csv', rows);
          }}
          className="flex items-center gap-1.5 px-3 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 text-xs rounded-lg transition-colors shrink-0"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
        <div className="flex gap-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5">
          {([
            { key: 'coverage-asc',  label: '↑ %' },
            { key: 'coverage-desc', label: '↓ %' },
            { key: 'alpha',         label: 'A–Z' },
            { key: 'critical',      label: '★ First' },
          ] as const).map(s => (
            <button key={s.key} onClick={() => setSortMode(s.key)}
              className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all ${sortMode === s.key ? 'bg-[var(--pro-azure)] text-white' : 'text-slate-500 hover:text-slate-600 dark:text-slate-300'}`}>
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-auto rounded-xl border border-slate-200/80 dark:border-slate-700/50">
        <table className="text-xs w-full">
          <thead>
            <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
              <th className="text-left px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Permission</th>
              <th className="text-center px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Coverage</th>
              <th className="text-left px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Granted To</th>
              <th className="text-center px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Critical</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((c, i) => (
              <tr key={c.permission} className={`border-b border-slate-200/60 dark:border-slate-700/30 ${i % 2 === 0 ? 'bg-slate-50/40 dark:bg-slate-900/20' : ''}`}>
                <td className="px-4 py-2 font-mono text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-1">
                    {isSensitivePerm(c.permission) && <Star className="w-3 h-3 text-yellow-400" />}
                    {c.permission}
                  </div>
                </td>
                <td className="px-4 py-2">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 min-w-[60px]">
                      <div
                        className={`h-1.5 rounded-full ${c.coveragePct >= 80 ? 'bg-[var(--pro-azure-50)]0' : c.coveragePct >= 40 ? 'bg-amber-500' : 'bg-rose-500'}`}
                        style={{ width: `${c.coveragePct}%` }}
                      />
                    </div>
                    <span className="text-slate-500 dark:text-slate-400 w-8 text-right">{c.coveragePct}%</span>
                  </div>
                </td>
                <td className="px-4 py-2">
                  <div className="flex flex-wrap gap-1">
                    {c.grantedTo.slice(0, 5).map(r => (
                      <span key={r} className={`px-1.5 py-0.5 rounded text-xs ${ROLE_METADATA[r].color.badge}`}>
                        {ROLE_METADATA[r].label}
                      </span>
                    ))}
                    {c.grantedTo.length > 5 && (
                      <span className="text-slate-500 text-xs">+{c.grantedTo.length - 5}</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-2 text-center">
                  {isSensitivePerm(c.permission) ? (
                    <Star className="w-3.5 h-3.5 text-yellow-400 mx-auto" />
                  ) : (
                    <span className="text-slate-700">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// Routes View
// -----------------------------------------------------------------------------

export function RoutesView() {
  const [roleFilter, setRoleFilter] = useState<AppRole | 'all'>('all');
  const [search, setSearch] = useState('');
  const [mfaOnly, setMfaOnly] = useState(false);

  const routes = useMemo(() => Object.entries(ROUTE_POLICY), []);

  const filtered = useMemo(() => {
    return routes.filter(([path, perm]) => {
      const matchSearch = path.toLowerCase().includes(search.toLowerCase()) ||
        perm.toLowerCase().includes(search.toLowerCase());
      const matchRole = roleFilter === 'all' || rbac.can(roleFilter, perm);
      const matchMfa = !mfaOnly || SENSITIVE_ROUTES.has(path);
      return matchSearch && matchRole && matchMfa;
    });
  }, [routes, search, roleFilter, mfaOnly]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search routes or permissions..."
            className="w-full pl-9 pr-4 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-600 dark:text-slate-300 placeholder-slate-500 focus:outline-none focus:border-teal-400" />
        </div>
        <select value={roleFilter} onChange={e => setRoleFilter(e.target.value as AppRole | 'all')}
          className="text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 text-slate-600 dark:text-slate-300">
          <option value="all">All Roles</option>
          {ALL_ROLES.map(r => <option key={r} value={r}>{ROLE_METADATA[r].label}</option>)}
        </select>
        <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 cursor-pointer select-none">
          <input type="checkbox" checked={mfaOnly} onChange={e => setMfaOnly(e.target.checked)}
            className="rounded border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-violet-500 focus:ring-0" />
          <Fingerprint className="w-3.5 h-3.5 text-violet-400" />
          MFA routes only
        </label>
        <span className="ovds-caption">{filtered.length} routes</span>
        <button
          onClick={() => {
            const rows = [['Route', 'Required Permission', 'MFA Required', 'Accessible By', 'Role Count']];
            filtered.forEach(([path, perm]) => {
              const mfa = SENSITIVE_ROUTES.has(path);
              const roles = ALL_ROLES.filter(r => rbac.can(r, perm));
              rows.push([path, perm, mfa ? 'yes' : 'no', roles.map(r => ROLE_METADATA[r].label).join('; '), String(roles.length)]);
            });
            exportCSV('route-access.csv', rows);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 text-xs rounded-lg transition-colors"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="overflow-auto rounded-xl border border-slate-200/80 dark:border-slate-700/50">
        <table className="text-xs w-full">
          <thead>
            <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
              <th className="text-left px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Route</th>
              <th className="text-left px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Required Permission</th>
              <th className="text-center px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">MFA</th>
              <th className="text-left px-4 py-2 text-slate-500 dark:text-slate-400 font-medium">Accessible By</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(([path, perm], i) => {
              const mfa = SENSITIVE_ROUTES.has(path);
              const accessibleRoles = ALL_ROLES.filter(r => rbac.can(r, perm));
              return (
                <tr key={path} className={`border-b border-slate-200/60 dark:border-slate-700/30 ${i % 2 === 0 ? 'bg-slate-50/40 dark:bg-slate-900/20' : ''}`}>
                  <td className="px-4 py-2 font-mono text-slate-600 dark:text-slate-300">{path}</td>
                  <td className="px-4 py-2">
                    <PermChip perm={perm as Permission} />
                  </td>
                  <td className="px-4 py-2 text-center">
                    {mfa ? <MfaBadge /> : <span className="text-slate-700">—</span>}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex flex-wrap gap-1">
                      {accessibleRoles.slice(0, 4).map(r => (
                        <span key={r} className={`px-1.5 py-0.5 rounded text-xs ${ROLE_METADATA[r].color.badge}`}>
                          {ROLE_METADATA[r].label}
                        </span>
                      ))}
                      {accessibleRoles.length > 4 && (
                        <span className="text-slate-500 text-xs">+{accessibleRoles.length - 4}</span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// IFRS View
// -----------------------------------------------------------------------------

