/* eslint-disable */
// Extracted from RolePermissions.tsx
// Exports: AbacBadge, RoleHierarchyPanel, PolicyRoleCheckPanel

import api from '../../../services/api';
import toast from 'react-hot-toast';
import { Building2, Check, CheckCircle2, ChevronDown, ChevronRight, Clock, Crosshair, Fingerprint, Info, Layers, Lock, Play, RefreshCw, Shield, ShieldCheck, User, XSquare } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ROLE_HIERARCHY, ROLE_METADATA } from '../../../rbac';
import type { AppRole } from '../../../rbac';
import { GROUP_CONFIG, WEIGHT_BAR, WEIGHT_COLOR } from './rbac-policy-panels';
import type { HierarchyData } from './rbac-policy-panels';
import { DEFAULT_SENSITIVE_PERMS, Toggle } from './rbac-policy-views';
export function AbacBadge({ active, label, color }: { active: boolean; label: string; color: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full border transition-colors
      ${active
        ? `${color} border-current bg-current/10`
        : 'text-slate-300 dark:text-slate-600 border-slate-200 dark:border-slate-700 bg-transparent'}`}>
      {active ? <Check className="w-2 h-2" /> : <span className="w-2 h-2 inline-block rounded-full border border-current opacity-40" />}
      {label}
    </span>
  );
}

export function RoleHierarchyPanel({ companyId }: { companyId?: string }) {
  const [open,        setOpen]        = useState(false);
  const [expanded,    setExpanded]    = useState<Set<string>>(new Set());
  const [filterGroup, setFilterGroup] = useState<string>('all');
  const [showPerms,   setShowPerms]   = useState<string | null>(null);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['rbac-hierarchy', companyId],
    queryFn: async () => {
      const res = await api.get('/settings/rbac/hierarchy', {
        params: { ...(companyId ? { companyId } : {}) },
      });
      return res.data?.data as HierarchyData | null;
    },
    enabled: open,
    staleTime: 60_000,
  });

  const toggleExpand = (role: string) =>
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(role)) {
        next.delete(role);
      } else {
        next.add(role);
      }
      return next;
    });

  const allGroups = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.roles.map(r => r.group)));
  }, [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    return filterGroup === 'all' ? data.roles : data.roles.filter(r => r.group === filterGroup);
  }, [data, filterGroup]);

  const maxWeight = 200;

  return (
    <div className="ovds-widget-card overflow-hidden">
      {/* header */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[var(--pro-azure)]" />
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Role Hierarchy</span>
          <span className="px-1.5 py-0.5 rounded-full bg-[var(--pro-azure-100)] dark:bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure-dark)] dark:text-green-300 text-[10px] font-bold">
            {data ? `${data.roles.length} roles` : 'LOADER'}
          </span>
          {data && (data.policy.ipActive || data.policy.timeActive || data.policy.mfaActive) && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
              ABAC active
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {open && (
            <button onClick={e => { e.stopPropagation(); refetch(); }}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded" aria-label="Refresh">
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
          )}
          {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {open && (
        <div className="border-t border-slate-100 dark:border-slate-800">
          {/* policy status bar */}
          {data && (
            <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active ABAC:</span>
              <AbacBadge active={data.policy.ipActive}   label="IP Whitelist" color="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
              <AbacBadge active={data.policy.timeActive} label="Time Window"  color="text-amber-600 dark:text-amber-400"   />
              <AbacBadge active={data.policy.mfaActive}  label="MFA Required" color="text-violet-600 dark:text-violet-400" />
              {!data.policy.ipActive && !data.policy.timeActive && !data.policy.mfaActive && (
                <span className="text-[10px] text-slate-400 italic">No ABAC restrictions configured — all roles unrestricted.</span>
              )}
            </div>
          )}

          {/* group filter tabs */}
          {data && (
            <div className="flex flex-wrap gap-1 px-3 py-2 border-b border-slate-100 dark:border-slate-800">
              <button onClick={() => setFilterGroup('all')}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium transition-colors
                  ${filterGroup === 'all' ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                All {data.roles.length}
              </button>
              {allGroups.map(g => (
                <button key={g} onClick={() => setFilterGroup(g)}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium transition-colors
                    ${filterGroup === g ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                  {GROUP_CONFIG[g]?.label ?? g}
                </button>
              ))}
            </div>
          )}

          {isLoading ? (
            <div className="p-4 space-y-2">
              {[1,2,3,4,5].map(i => <div key={i} className="h-10 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />)}
            </div>
          ) : !data ? (
            <div className="p-8 text-center text-xs text-slate-400">Failed to load hierarchy.</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No roles in this group.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filtered.map(node => {
                const isExpandedNode = expanded.has(node.role);
                const groupCfg       = GROUP_CONFIG[node.group] ?? GROUP_CONFIG.other;
                const meta           = ROLE_METADATA[node.role as AppRole];
                const dotCls         = meta?.color?.dot ?? 'bg-slate-400';
                const anyAbac        = node.abac.ipCheck || node.abac.timeCheck || node.abac.mfaCheck;
                const barPct         = Math.round((node.weight / maxWeight) * 100);

                return (
                  <div key={node.role}>
                    {/* row */}
                    <div
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/30 cursor-pointer transition-colors"
                      onClick={() => toggleExpand(node.role)}
                    >
                      {/* expand chevron */}
                      <span className="shrink-0 w-4 text-slate-400">
                        {node.childRoles.length > 0
                          ? (isExpandedNode ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />)
                          : <span className="w-3.5 h-3.5 inline-block" />}
                      </span>

                      {/* role dot */}
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotCls}`} />

                      {/* name + description */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">{node.label}</span>
                          <span className={`text-[9px] font-mono font-bold ${groupCfg.color} opacity-70`}>{node.role}</span>
                          {node.isSuperBypass && (
                            <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400">BYPASS</span>
                          )}
                          {node.isDevBypass && (
                            <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400">DEV</span>
                          )}
                          {anyAbac && (
                            <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400">ABAC</span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">{node.description}</p>
                      </div>

                      {/* weight bar */}
                      <div className="hidden sm:flex items-center gap-2 shrink-0">
                        <div className="w-20 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className={`h-1.5 rounded-full ${WEIGHT_BAR(node.weight)}`} style={{ width: `${barPct}%` }} />
                        </div>
                        <span className={`text-[10px] font-bold tabular-nums w-8 text-right ${WEIGHT_COLOR(node.weight)}`}>{node.weight}</span>
                      </div>

                      {/* perm count */}
                      <span className="text-[10px] text-slate-400 shrink-0 w-12 text-right tabular-nums">
                        {node.permissionCount}p
                      </span>
                    </div>

                    {/* expanded detail */}
                    {isExpandedNode && (
                      <div className="px-10 py-3 bg-slate-50/60 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-800 space-y-3">
                        {/* ABAC enforcement per layer */}
                        <div>
                          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Security policy enforcement</p>
                          <div className="flex flex-wrap gap-2">
                            {node.isSuperBypass ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-semibold">
                                ⚡ Bypasses ALL ABAC checks (super-admin)
                              </span>
                            ) : (
                              <>
                                <AbacBadge active={node.abac.ipCheck}   label="IP check"   color="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
                                <AbacBadge active={node.abac.timeCheck} label="Time check" color="text-amber-600 dark:text-amber-400"   />
                                <AbacBadge active={node.abac.mfaCheck}  label="MFA check"  color="text-violet-600 dark:text-violet-400" />
                                {node.abac.crossTenantExempt && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 font-semibold">
                                    cross-tenant exempt
                                  </span>
                                )}
                                {!node.abac.ipCheck && !node.abac.timeCheck && !node.abac.mfaCheck && (
                                  <span className="text-[10px] text-slate-400 italic">
                                    {node.sensitiveCount === 0
                                      ? 'No sensitive permissions — ABAC checks never triggered.'
                                      : 'Has sensitive perms but no active policy restrictions.'}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        {/* parent / children */}
                        <div className="flex flex-wrap gap-4">
                          {node.parentRole && (
                            <div>
                              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Reports to</p>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                                {ROLE_METADATA[node.parentRole as AppRole]?.label ?? node.parentRole}
                              </span>
                            </div>
                          )}
                          {node.childRoles.length > 0 && (
                            <div>
                              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Direct subordinates</p>
                              <div className="flex flex-wrap gap-1">
                                {node.childRoles.map(cr => (
                                  <span key={cr} className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                                    {ROLE_METADATA[cr as AppRole]?.label ?? cr}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* sensitive perm count + toggle */}
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">{node.sensitiveCount}</span> sensitive /{' '}
                            <span className="font-semibold text-slate-700 dark:text-slate-300">{node.permissionCount}</span> total permissions
                          </span>
                          <button
                            onClick={e => { e.stopPropagation(); setShowPerms(showPerms === node.role ? null : node.role); }}
                            className="text-[10px] text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] hover:underline font-medium"
                          >
                            {showPerms === node.role ? 'Hide permissions ▲' : 'Show permissions ▼'}
                          </button>
                        </div>

                        {/* permission list */}
                        {showPerms === node.role && (
                          <div className="flex flex-wrap gap-1 max-h-40 overflow-y-auto pr-1">
                            {node.isSuperBypass ? (
                              <span className="text-[10px] text-slate-400 italic">All permissions (super-admin bypass).</span>
                            ) : (
                              (data?.roles.find(r => r.role === node.role)?.permissions ?? []).map((p: string) => (
                                <span key={p}
                                  className={`text-[9px] font-mono px-1.5 py-0.5 rounded border
                                    ${DEFAULT_SENSITIVE_PERMS.includes(p)
                                      ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400'
                                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>
                                  {p}
                                </span>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// PolicyRoleCheckPanel — full ABAC decision chain for any (role, permissions) pair
// ---------------------------------------------------------------------------

const ALL_ROLE_OPTIONS: Array<{ value: string; label: string }> = Object.entries(ROLE_METADATA)
  .map(([role, meta]) => ({ value: role, label: `${meta.label} (${role})` }))
  .sort((a, b) => {
    const wa = (ROLE_HIERARCHY as Record<string, number>)[a.value] ?? 0;
    const wb = (ROLE_HIERARCHY as Record<string, number>)[b.value] ?? 0;
    return wb - wa;
  });

const CHECK_PRESETS = [
  { label: 'Fund transfer (OVDS)',       role: 'OVDS',         perms: 'fund_transfers:approve' },
  { label: 'Payroll approve (HR)',       role: 'HR',           perms: 'payroll:approve'        },
  { label: 'Role write (ADMIN)',         role: 'ADMIN',        perms: 'role_permissions:write' },
  { label: 'System deploy (DEVELOPER)', role: 'DEVELOPER',    perms: 'system:deploy'          },
  { label: 'VAT file (FINANCE)',         role: 'FINANCE',      perms: 'vat:file'               },
  { label: 'Invoice read (EMPLOYEE)',    role: 'EMPLOYEE',     perms: 'invoices:read'          },
  { label: 'Audit certify (EXTERNAL)',   role: 'EXTERNAL_AUDITOR', perms: 'external_audit:certify' },
];

type LayerResult = { layer: string; result: 'pass' | 'fail' | 'bypass' | 'skipped'; reason: string };
type CheckData = { role: string; allowed: boolean; layers: LayerResult[]; policy: object | null };

const LAYER_META: Record<string, { icon: React.ReactNode; label: string }> = {
  'super-bypass':        { icon: <ShieldCheck className="w-3.5 h-3.5" />, label: 'Super-user bypass' },
  'cross-tenant':        { icon: <Building2   className="w-3.5 h-3.5" />, label: 'Cross-tenant isolation' },
  'sensitive-perm-gate': { icon: <Lock        className="w-3.5 h-3.5" />, label: 'Sensitive permission gate' },
  'ip-whitelist':        { icon: <Shield      className="w-3.5 h-3.5" />, label: 'IP whitelist' },
  'time-window':         { icon: <Clock       className="w-3.5 h-3.5" />, label: 'Time window' },
  'mfa':                 { icon: <Fingerprint className="w-3.5 h-3.5" />, label: 'MFA requirement' },
  'ownership':           { icon: <User        className="w-3.5 h-3.5" />, label: 'Data ownership' },
};

export function PolicyRoleCheckPanel({ companyId }: { companyId?: string }) {
  const [open,       setOpen]       = useState(false);
  const [role,       setRole]       = useState('ADMIN');
  const [permsRaw,   setPermsRaw]   = useState('role_permissions:write');
  const [ip,         setIp]         = useState('');
  const [timeStr,    setTimeStr]    = useState('');
  const [mfaOn,      setMfaOn]      = useState(false);
  const [ownerId,    setOwnerId]    = useState('');
  const [requestorId,setRequestorId]= useState('');
  const [result,     setResult]     = useState<CheckData | null>(null);
  const [running,    setRunning]    = useState(false);

  // Auto-fill "now" when panel opens
  const prevOpen = useRef(false);
  useEffect(() => {
    if (open && !prevOpen.current) {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      setTimeStr(`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`);
    }
    prevOpen.current = open;
  }, [open]);

  const applyPreset = (p: typeof CHECK_PRESETS[0]) => {
    setRole(p.role);
    setPermsRaw(p.perms);
    setResult(null);
  };

  const runCheck = async () => {
    setRunning(true);
    setResult(null);
    try {
      const body: Record<string, unknown> = {
        role,
        permissions: permsRaw.split(',').map(s => s.trim()).filter(Boolean),
        mfaVerified: mfaOn,
        mfaEnrolled: mfaOn,
        ...(companyId  ? { companyId }     : {}),
        ...(ip.trim()  ? { ipAddress: ip.trim() } : {}),
        ...(timeStr    ? { requestTime: new Date(timeStr).toISOString() } : {}),
        ...(ownerId    ? { resourceOwnerId: ownerId.trim() }    : {}),
        ...(requestorId? { requestorUserId: requestorId.trim() }: {}),
      };
      const res = await api.post('/settings/security-policy/check-role', body);
      setResult(res.data?.data ?? null);
    } catch (e: any) {
      const msg = e?.response?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? e?.message ?? 'Check failed'));
    } finally { setRunning(false); }
  };

  const resultIcon = (r: LayerResult['result']) => {
    if (r === 'pass')   return <CheckCircle2 className="w-3.5 h-3.5 text-[var(--pro-azure)] shrink-0" />;
    if (r === 'fail')   return <XSquare      className="w-3.5 h-3.5 text-rose-500 shrink-0" />;
    if (r === 'bypass') return <ShieldCheck  className="w-3.5 h-3.5 text-blue-500 shrink-0" />;
    return <span className="w-3.5 h-3.5 shrink-0 inline-block rounded-full border border-slate-400 opacity-30" />;
  };

  const resultBadge = (r: LayerResult['result']) => {
    const base = 'text-[9px] font-bold px-1.5 py-0.5 rounded-full ml-1.5';
    if (r === 'pass')   return `${base} bg-[var(--pro-azure-100)] dark:bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)]`;
    if (r === 'fail')   return `${base} bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-400`;
    if (r === 'bypass') return `${base} bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400`;
    return `${base} bg-slate-100 dark:bg-slate-700 text-slate-500`;
  };

  return (
    <div className="ovds-widget-card overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Crosshair className="w-4 h-4 text-rose-500" />
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Role Access Check</span>
          <span className="px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-[10px] font-bold">LIVE</span>
        </div>
        {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
      </button>

      {open && (
        <div className="border-t border-slate-100 dark:border-slate-800 p-4 space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Run a complete ABAC enforcement decision chain for any role and permission — see exactly which layers pass, fail, are bypassed, or are skipped.
          </p>

          {/* Quick presets */}
          <div>
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Quick presets</p>
            <div className="flex flex-wrap gap-1.5">
              {CHECK_PRESETS.map(p => (
                <button key={p.label} onClick={() => applyPreset(p)}
                  className={`px-2 py-0.5 text-[10px] font-medium rounded-full border transition-colors
                    ${role === p.role && permsRaw === p.perms
                      ? 'bg-rose-100 dark:bg-rose-500/20 border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:border-rose-300'}`}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Role + permissions */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Role</label>
              <select value={role} onChange={e => { setRole(e.target.value); setResult(null); }}
                className="w-full mt-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-rose-500 text-slate-700 dark:text-slate-300">
                {ALL_ROLE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Permissions (comma-separated)</label>
              <input type="text" value={permsRaw} onChange={e => { setPermsRaw(e.target.value); setResult(null); }}
                placeholder="fund_transfers:approve"
                className="w-full mt-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-rose-500 font-mono text-slate-700 dark:text-slate-300" />
            </div>
          </div>

          {/* Context: IP, time, MFA */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Source IP</label>
              <input type="text" value={ip} onChange={e => setIp(e.target.value)}
                placeholder="blank = 127.0.0.1"
                className="w-full mt-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-rose-500 font-mono text-slate-700 dark:text-slate-300" />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Request Time</label>
              <input type="datetime-local" value={timeStr} onChange={e => setTimeStr(e.target.value)}
                className="w-full mt-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-rose-500 text-slate-700 dark:text-slate-300" />
            </div>
          </div>

          {/* Ownership context (optional) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Resource owner ID <span className="font-normal opacity-60">(optional)</span></label>
              <input type="text" value={ownerId} onChange={e => setOwnerId(e.target.value)}
                placeholder="user UUID of resource owner"
                className="w-full mt-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-rose-500 font-mono text-slate-700 dark:text-slate-300" />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Requestor user ID <span className="font-normal opacity-60">(optional)</span></label>
              <input type="text" value={requestorId} onChange={e => setRequestorId(e.target.value)}
                placeholder="user UUID making the request"
                className="w-full mt-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-rose-500 font-mono text-slate-700 dark:text-slate-300" />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Toggle checked={mfaOn} onChange={setMfaOn} colorClass="bg-violet-500" />
              <span className={`text-xs font-medium ${mfaOn ? 'text-violet-600 dark:text-violet-400' : 'text-slate-400'}`}>MFA verified</span>
            </div>
            <button onClick={runCheck} disabled={running || !role || !permsRaw.trim()}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors">
              {running ? <><RefreshCw className="w-3 h-3 animate-spin" />Checking…</> : <><Play className="w-3 h-3" />Check Access</>}
            </button>
          </div>

          {/* Result */}
          {result && (
            <div className={`rounded-xl border p-4 space-y-3 ${
              result.allowed
                ? 'bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10 border-[var(--pro-azure-100)] dark:border-[var(--pro-azure)]/30'
                : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30'
            }`}>
              {/* verdict */}
              <div className="flex items-center gap-2">
                {result.allowed
                  ? <CheckCircle2 className="w-4 h-4 text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
                  : <XSquare      className="w-4 h-4 text-rose-600 dark:text-rose-400" />}
                <span className={`text-sm font-bold ${result.allowed ? 'text-[var(--pro-azure-dark)] dark:text-green-300' : 'text-rose-700 dark:text-rose-300'}`}>
                  {result.allowed ? `${result.role} — Access GRANTED` : `${result.role} — Access DENIED`}
                </span>
              </div>

              {/* layer breakdown */}
              <div className="space-y-2">
                {result.layers.map((layer, i) => {
                  const meta = LAYER_META[layer.layer] ?? { icon: <Info className="w-3.5 h-3.5" />, label: layer.layer };
                  return (
                    <div key={i} className="flex items-start gap-2 text-xs">
                      <div className={`mt-0.5 shrink-0
                        ${layer.result === 'pass'   ? 'text-[var(--pro-azure)]'
                        : layer.result === 'fail'   ? 'text-rose-500'
                        : layer.result === 'bypass' ? 'text-blue-500'
                        :                             'text-slate-400'}`}>
                        {resultIcon(layer.result)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center flex-wrap gap-1">
                          <span className="text-slate-500 dark:text-slate-400 shrink-0">{meta.icon}</span>
                          <span className="font-semibold text-slate-700 dark:text-slate-300">{meta.label}</span>
                          <span className={resultBadge(layer.result)}>{layer.result.toUpperCase()}</span>
                        </div>
                        <p className="mt-0.5 text-slate-500 dark:text-slate-400 break-words">{layer.reason}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}


