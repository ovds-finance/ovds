/* eslint-disable */
// Extracted from RolePermissions.tsx
// Exports: SecurityPolicyPanel, PolicySimulatePanel, PolicyHistoryPanel, AllCompaniesPanel

import api from '../../../services/api';
import toast from 'react-hot-toast';
import { useCompanyId } from '../../../features/settings/rbac/rbac-policy-views';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRbac } from '../../../hooks/useRbac';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Building2, Check, CheckCheck, CheckCircle2, ChevronDown, ChevronRight, Clock, Copy, Fingerprint, FlaskConical, History, Lock, Play, RefreshCw, Save, Shield, ShieldCheck, SortAsc, SortDesc, Trash, X, XSquare } from 'lucide-react';
import { PolicyRoleCheckPanel, RoleHierarchyPanel } from '../../../features/settings/rbac/rbac-hierarchy-panels';
import { useAuth } from '../../../rbac/AuthContext';
import { fmtDateTime } from '../../../components/ui';
import { COMMON_TIMEZONES, DEFAULT_SENSITIVE_PERMS, Toggle, calcPolicyScore, validateIpOrCidr } from './rbac-policy-views';
export function SecurityPolicyPanel() {
  const companyId  = useCompanyId();
  const qc         = useQueryClient();
  const { can }    = useRbac();
  const canWrite   = can('role_permissions:write') || can('settings:write');

  const { data: loaded, isLoading } = useQuery({
    queryKey: ['security-policy', companyId],
    queryFn: async () => {
      const res = await api.get('/settings/security-policy', {
        params: { ...(companyId ? { companyId } : {}) },
      });
      return (res.data?.data ?? null) as {
        companyId: string; companyName: string;
        policy: {
          ipWhitelist?: string[];
          allowedHours?: { start: string; end: string; timezone: string } | null;
          mfaRequired?: boolean;
          sensitivePerms?: string[];
        } | null;
      } | null;
    },
  });

  const policy = loaded?.policy ?? {};

  // ── form state ────────────────────────────────────────────────────────────
  const [ipInput,     setIpInput]     = useState('');
  const [ipError,     setIpError]     = useState<string | null>(null);
  const [ipList,      setIpList]      = useState<string[]>([]);
  const [hoursOn,     setHoursOn]     = useState(false);
  const [start,       setStart]       = useState('09:00');
  const [end,         setEnd]         = useState('17:00');
  const [tz,          setTz]          = useState('Africa/Addis_Ababa');
  const [mfaOn,       setMfaOn]       = useState(false);
  const [extraPerms,  setExtraPerms]  = useState<string[]>([]);
  const [permInput,   setPermInput]   = useState('');
  const [saving,      setSaving]      = useState(false);
  const [previewCopied, setPreviewCopied] = useState(false);

  // ── load from server ─────────────────────────────────────────────────────
  const loadState = useCallback(() => {
    if (!loaded) return;
    const p = loaded.policy ?? {};
    setIpList(p.ipWhitelist ?? []);
    setHoursOn(!!p.allowedHours);
    setStart(p.allowedHours?.start ?? '09:00');
    setEnd(p.allowedHours?.end ?? '17:00');
    setTz(p.allowedHours?.timezone ?? 'Africa/Addis_Ababa');
    setMfaOn(p.mfaRequired ?? false);
    setExtraPerms(p.sensitivePerms ?? []);
  }, [loaded]);  

  useEffect(() => { loadState(); }, [loadState]);

  // ── dirty check ──────────────────────────────────────────────────────────
  const savedIpList     = policy.ipWhitelist     ?? [];
  const savedHoursOn    = !!policy.allowedHours;
  const savedStart      = policy.allowedHours?.start    ?? '09:00';
  const savedEnd        = policy.allowedHours?.end      ?? '17:00';
  const savedTz         = policy.allowedHours?.timezone ?? 'Africa/Addis_Ababa';
  const savedMfaOn      = policy.mfaRequired ?? false;
  const savedExtraPerms = policy.sensitivePerms ?? [];

  const isDirty = useMemo(() => {
    if (!loaded) return false;
    const ipChanged   = JSON.stringify([...ipList].sort()) !== JSON.stringify([...savedIpList].sort());
    const hoursChanged = hoursOn !== savedHoursOn || start !== savedStart || end !== savedEnd || tz !== savedTz;
    const mfaChanged   = mfaOn !== savedMfaOn;
    const permsChanged = JSON.stringify([...extraPerms].sort()) !== JSON.stringify([...savedExtraPerms].sort());
    return ipChanged || hoursChanged || mfaChanged || permsChanged;
  }, [ipList, hoursOn, start, end, tz, mfaOn, extraPerms, loaded,
      savedIpList, savedHoursOn, savedStart, savedEnd, savedTz, savedMfaOn, savedExtraPerms]);

  // ── score ─────────────────────────────────────────────────────────────────
  const score = useMemo(() => calcPolicyScore(ipList, hoursOn, mfaOn, extraPerms), [ipList, hoursOn, mfaOn, extraPerms]);
  const scoreColor = score >= 70 ? 'text-[var(--pro-azure)]' : score >= 40 ? 'text-amber-500' : 'text-rose-500';
  const scoreBarColor = score >= 70 ? 'bg-[var(--pro-azure-50)]0' : score >= 40 ? 'bg-amber-500' : 'bg-rose-500';
  const scoreLabel = score >= 70 ? 'Strong' : score >= 40 ? 'Moderate' : 'Weak';

  // ── IP helpers ────────────────────────────────────────────────────────────
  const addIp = () => {
    const t = ipInput.trim();
    const err = validateIpOrCidr(t);
    if (err) { setIpError(err); return; }
    if (ipList.includes(t)) { setIpError('Already in the list.'); return; }
    setIpList(l => [...l, t]);
    setIpInput('');
    setIpError(null);
  };
  const removeIp = (ip: string) => setIpList(l => l.filter(x => x !== ip));

  // ── extra perm helpers ────────────────────────────────────────────────────
  const addPerm = () => {
    const t = permInput.trim();
    if (!t) return;
    if (DEFAULT_SENSITIVE_PERMS.includes(t)) { toast.error('Already in the default set.'); return; }
    if (extraPerms.includes(t)) { toast.error('Already added.'); return; }
    setExtraPerms(p => [...p, t]);
    setPermInput('');
  };
  const removePerm = (p: string) => setExtraPerms(list => list.filter(x => x !== p));

  // ── save ──────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true);
    try {
      await api.patch('/settings/security-policy', {
        ...(companyId ? { companyId } : {}),
        ipWhitelist:   ipList,
        allowedHours:  hoursOn ? { start, end, timezone: tz } : null,
        mfaRequired:   mfaOn,
        sensitivePerms: extraPerms.length > 0 ? extraPerms : undefined,
      });
      qc.invalidateQueries({ queryKey: ['security-policy', companyId] });
      qc.invalidateQueries({ queryKey: ['security-policy-history', companyId] });
      toast.success('Security policy saved');
    } catch (e: any) {
      // Surface DTO validation errors from the backend (class-validator returns
      // an array under response.data.message when ValidationPipe fires)
      const msg = e?.response?.data?.message;
      if (Array.isArray(msg)) {
        toast.error(msg[0] ?? 'Validation error');
      } else {
        toast.error(msg ?? e?.message ?? 'Failed to save policy');
      }
    }
    finally { setSaving(false); }
  };

  const handleReset = async () => {
    if (!confirm('Reset the entire security policy? This clears all restrictions and cannot be undone.')) return;
    setSaving(true);
    try {
      await api.delete('/settings/security-policy', {
        params: { ...(companyId ? { companyId } : {}) },
      });
      qc.invalidateQueries({ queryKey: ['security-policy', companyId] });
      qc.invalidateQueries({ queryKey: ['security-policy-history', companyId] });
      toast.success('Security policy reset');
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? e?.message ?? 'Reset failed');
    } finally { setSaving(false); }
  };

  // ── preview JSON ──────────────────────────────────────────────────────────
  const previewObj = {
    ipWhitelist:    ipList.length > 0 ? ipList : '(unrestricted)',
    allowedHours:   hoursOn ? { start, end, timezone: tz } : '(unrestricted)',
    mfaRequired:    mfaOn,
    sensitivePerms: extraPerms.length > 0
      ? { defaults: DEFAULT_SENSITIVE_PERMS, extras: extraPerms }
      : '(defaults only)',
  };
  const previewJson = JSON.stringify(previewObj, null, 2);

  const copyPreview = () => {
    navigator.clipboard.writeText(previewJson).then(() => {
      setPreviewCopied(true);
      setTimeout(() => setPreviewCopied(false), 2000);
    });
  };

  if (isLoading) return (
    <div className="space-y-3">
      {[1,2,3,4].map(i => <div key={i} className="h-16 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />)}
    </div>
  );

  return (
    <div className="space-y-5 max-w-2xl">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Tenant Security Policy</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            ABAC rules enforced on every sensitive write for{' '}
            <span className="font-semibold">{loaded?.companyName ?? 'this company'}</span>.{' '}
            Stored in <code className="text-[10px] bg-slate-100 dark:bg-slate-800 px-1 rounded">company.securityPolicy</code>.
          </p>
        </div>
        <button onClick={handleSave} disabled={!canWrite || saving}
          className="ovds-btn-primary flex items-center gap-1.5 text-xs shrink-0 disabled:opacity-50">
          {saving ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
          {saving ? 'Saving…' : 'Save Policy'}
        </button>
        {canWrite && (
          <button onClick={handleReset} disabled={saving}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg border border-rose-200 dark:border-rose-500/30 transition-colors disabled:opacity-40"
            title="Reset entire policy to defaults">
            <Trash className="w-3 h-3" /> Reset
          </button>
        )}
      </div>

      {/* ── Policy Strength Score ─────────────────────────────────────── */}
      <div className="ovds-widget-card p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Policy Strength</span>
          </div>
          <span className={`text-sm font-bold tabular-nums ${scoreColor}`}>
            {score}/100 — {scoreLabel}
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-2 rounded-full transition-all duration-500 ${scoreBarColor}`}
            style={{ width: `${score}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {[
            { label: 'IP Restriction',   active: ipList.length > 0, points: 35 },
            { label: 'Time Window',       active: hoursOn,           points: 25 },
            { label: 'MFA Required',      active: mfaOn,             points: 30 },
            { label: 'Extra Perms',       active: extraPerms.length > 0, points: 10 },
          ].map(({ label, active, points }) => (
            <span key={label}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border transition-colors
                ${active
                  ? 'bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10 border-[var(--pro-azure-100)] dark:border-[var(--pro-azure)]/30 text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)]'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'}`}>
              {active
                ? <Check className="w-2.5 h-2.5" />
                : <span className="w-2.5 h-2.5 inline-block rounded-full border border-current opacity-40" />}
              {label} <span className="opacity-60">+{points}</span>
            </span>
          ))}
        </div>
      </div>

      {/* ── Unsaved changes banner ────────────────────────────────────── */}
      {isDirty && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30">
          <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="font-medium">You have unsaved changes.</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={loadState}
              className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline">
              Reset
            </button>
            <button onClick={handleSave} disabled={!canWrite || saving}
              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors">
              {saving ? 'Saving…' : 'Save now'}
            </button>
          </div>
        </div>
      )}

      {/* ── IP Whitelist ──────────────────────────────────────────────── */}
      <div className="ovds-widget-card">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[var(--pro-azure)]" />
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">IP Whitelist</span>
            {ipList.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[var(--pro-azure-100)] dark:bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)] text-[10px] font-bold">
                {ipList.length}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Restrict sensitive operations (fund transfers, payroll approvals, role changes) to specific IPs or CIDR blocks.
            Empty = all IPs allowed.
          </p>
        </div>
        <div className="p-4 space-y-3">
          {ipList.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {ipList.map(ip => (
                <span key={ip}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-300">
                  {ip}
                  {canWrite && (
                    <button onClick={() => removeIp(ip)} aria-label={`Remove ${ip}`}
                      className="text-slate-400 hover:text-rose-500 transition-colors">
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">No IP restrictions — all addresses permitted.</p>
          )}
          {canWrite && (
            <div className="space-y-1">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={ipInput}
                  onChange={e => { setIpInput(e.target.value); setIpError(null); }}
                  onKeyDown={e => e.key === 'Enter' && addIp()}
                  placeholder="196.188.0.0/16 or 10.0.0.1"
                  className={`flex-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border rounded-lg
                    focus:outline-none font-mono text-slate-700 dark:text-slate-300 transition-colors
                    ${ipError
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-slate-200 dark:border-slate-700 focus:border-[var(--pro-azure)]'}`}
                />
                <button onClick={addIp} disabled={!ipInput.trim()}
                  className="px-3 py-1.5 bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] disabled:opacity-40 text-white text-xs font-bold rounded-lg transition-colors">
                  Add
                </button>
              </div>
              {ipError && (
                <p className="flex items-center gap-1 text-[10px] text-rose-500">
                  <AlertTriangle className="w-3 h-3 shrink-0" />{ipError}
                </p>
              )}
            </div>
          )}
          <p className="text-[10px] text-slate-400">
            Supports exact IPs and CIDR notation.
            IPv6-mapped IPv4 (<code className="bg-slate-100 dark:bg-slate-800 px-1 rounded">::ffff:</code>) normalised automatically.
          </p>
        </div>
      </div>

      {/* ── Allowed Hours ─────────────────────────────────────────────── */}
      <div className="ovds-widget-card">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Allowed Hours</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-medium ${hoursOn ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'}`}>
                {hoursOn ? 'Enabled' : 'Disabled'}
              </span>
              <Toggle checked={hoursOn} onChange={setHoursOn} disabled={!canWrite} colorClass="bg-amber-500" />
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Restrict sensitive ops to a business-hours window in the tenant's timezone.
          </p>
        </div>
        <div className={`p-4 space-y-3 transition-opacity duration-200 ${hoursOn ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
          <div className="grid grid-cols-3 gap-3">
            {([['Start', start, setStart], ['End', end, setEnd]] as const).map(([label, val, setter]) => (
              <div key={label as string}>
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {label as string}
                </label>
                <input type="time" value={val as string}
                  onChange={e => (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-[var(--pro-azure)] text-slate-700 dark:text-slate-300" />
              </div>
            ))}
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Timezone</label>
              <select value={tz} onChange={e => setTz(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-[var(--pro-azure)] text-slate-700 dark:text-slate-300">
                {COMMON_TIMEZONES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          {hoursOn && start >= end && (
            <p className="flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              Start time is not before end time — the window may not match your intent.
            </p>
          )}
          <p className="text-[10px] text-slate-400">Requests outside the window receive a 403 for sensitive permissions.</p>
        </div>
      </div>

      {/* ── Require MFA ──────────────────────────────────────────────── */}
      <div className="ovds-widget-card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Fingerprint className="w-4 h-4 text-violet-500" />
            <div>
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Require MFA</span>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Sensitive write/approve operations require a verified MFA session (<code className="text-[10px] bg-slate-100 dark:bg-slate-800 px-1 rounded">mfaVerified</code> JWT claim).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`text-xs font-medium ${mfaOn ? 'text-violet-600 dark:text-violet-400' : 'text-slate-400'}`}>
              {mfaOn ? 'Enabled' : 'Disabled'}
            </span>
            <Toggle checked={mfaOn} onChange={setMfaOn} disabled={!canWrite} colorClass="bg-violet-500" />
          </div>
        </div>
      </div>

      {/* ── Sensitive Permissions ─────────────────────────────────────── */}
      <div className="ovds-widget-card">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-rose-500" />
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Sensitive Permissions</span>
            {extraPerms.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-400 text-[10px] font-bold">
                +{extraPerms.length}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Permissions that trigger IP whitelist and time-window enforcement.
            The defaults below always apply; add extras to extend coverage.
          </p>
        </div>
        <div className="p-4 space-y-4">
          {/* Default set — read-only chips */}
          <div>
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Default set (always active)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_SENSITIVE_PERMS.map(p => (
                <span key={p}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-[10px] font-mono text-rose-700 dark:text-rose-400">
                  <Lock className="w-2.5 h-2.5 opacity-60" />{p}
                </span>
              ))}
            </div>
          </div>

          {/* Extra perms */}
          <div>
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Extra permissions (this tenant)
            </p>
            {extraPerms.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {extraPerms.map(p => (
                  <span key={p}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-[10px] font-mono text-amber-700 dark:text-amber-400">
                    {p}
                    {canWrite && (
                      <button onClick={() => removePerm(p)} aria-label={`Remove ${p}`}
                        className="text-amber-400 hover:text-rose-500 transition-colors">
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic mb-3">No extras — only the defaults apply.</p>
            )}
            {canWrite && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={permInput}
                  onChange={e => setPermInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addPerm()}
                  placeholder="e.g. custom_module:approve"
                  className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-rose-400 font-mono text-slate-700 dark:text-slate-300"
                />
                <button onClick={addPerm} disabled={!permInput.trim()}
                  className="px-3 py-1.5 bg-rose-500 hover:bg-rose-600 disabled:opacity-40 text-white text-xs font-bold rounded-lg transition-colors">
                  Add
                </button>
              </div>
            )}
            <p className="text-[10px] text-slate-400 mt-1">
              Extras <strong>extend</strong> the default set — they do not replace it.
              Use <code className="bg-slate-100 dark:bg-slate-800 px-1 rounded">module:action</code> format.
            </p>
          </div>
        </div>
      </div>

      {/* ── Effective Policy Preview ──────────────────────────────────── */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-700">
          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Effective Policy Preview
          </p>
          <button onClick={copyPreview}
            className="flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors">
            {previewCopied ? <CheckCheck className="w-3 h-3 text-[var(--pro-azure)]" /> : <Copy className="w-3 h-3" />}
            {previewCopied ? 'Copied!' : 'Copy JSON'}
          </button>
        </div>
        <pre className="p-4 text-[10px] font-mono text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
          {previewJson}
        </pre>
      </div>

      {/* ── Bottom panels: Simulate + History + All Companies ─────── */}
      <PolicySimulatePanel companyId={companyId} />
      <PolicyHistoryPanel  companyId={companyId} />
      <AllCompaniesPanel />
      <RoleHierarchyPanel  companyId={companyId} />
      <PolicyRoleCheckPanel companyId={companyId} />

    </div>
  );
}

// ---------------------------------------------------------------------------
// PolicySimulatePanel — test an IP / time / MFA combo against the saved policy
// ---------------------------------------------------------------------------
const SIMULATE_PRESETS = [
  { label: 'Fund Transfer',  perms: 'fund_transfers:approve' },
  { label: 'Payroll',        perms: 'payroll:approve' },
  { label: 'Role Change',    perms: 'role_permissions:write' },
  { label: 'Deploy',         perms: 'system:deploy' },
  { label: 'VAT Filing',     perms: 'vat:file' },
];

export function PolicySimulatePanel({ companyId }: { companyId?: string }) {
  const [ip,       setIp]       = useState('');
  const [timeStr,  setTimeStr]  = useState('');
  const [mfa,      setMfa]      = useState(false);
  const [permsRaw, setPermsRaw] = useState('fund_transfers:approve');
  const [result,   setResult]   = useState<null | {
    allowed: boolean;
    checks: Array<{ check: string; result: 'pass' | 'fail' | 'skipped'; reason: string }>;
    policy: Record<string, unknown>;
  }>(null);
  const [running, setRunning] = useState(false);
  const [open,    setOpen]    = useState(false);

  // Pre-fill "now" when panel first opens
  const prevOpen = useRef(false);
  useEffect(() => {
    if (open && !prevOpen.current) {
      // datetime-local format: yyyy-MM-ddTHH:mm
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      setTimeStr(
        `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`
      );
    }
    prevOpen.current = open;
  }, [open]);

  const runTest = async () => {
    setRunning(true);
    setResult(null);
    try {
      const body: Record<string, unknown> = {
        ...(companyId ? { companyId } : {}),
        permissions: permsRaw.split(',').map(s => s.trim()).filter(Boolean),
        mfaVerified: mfa,
      };
      if (ip.trim())      body.ipAddress   = ip.trim();
      if (timeStr.trim()) body.requestTime = new Date(timeStr).toISOString();
      const res = await api.post('/settings/security-policy/test', body);
      setResult(res.data?.data ?? null);
    } catch (e: any) {
      const msg = e?.response?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? e?.message ?? 'Simulation failed'));
    } finally { setRunning(false); }
  };

  const checkIcon = (r: 'pass' | 'fail' | 'skipped') => {
    if (r === 'pass') return <CheckCircle2 className="w-3.5 h-3.5 text-[var(--pro-azure)] shrink-0" />;
    if (r === 'fail') return <XSquare      className="w-3.5 h-3.5 text-rose-500 shrink-0" />;
    return <span className="w-3.5 h-3.5 shrink-0 inline-block rounded-full border border-slate-400 opacity-40" />;
  };

  return (
    <div className="ovds-widget-card overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
      >
        <div className="flex items-center gap-2">
          <FlaskConical className="w-4 h-4 text-violet-500" />
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Policy Simulator</span>
          <span className="px-1.5 py-0.5 rounded-full bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 text-[10px] font-bold">TEST</span>
        </div>
        {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
      </button>

      {open && (
        <div className="border-t border-slate-100 dark:border-slate-800 p-4 space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Test how the <em>saved</em> policy responds to a given IP, time, and MFA state — without making a real write.
          </p>

          {/* Quick presets */}
          <div>
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Quick presets</p>
            <div className="flex flex-wrap gap-1.5">
              {SIMULATE_PRESETS.map(p => (
                <button
                  key={p.label}
                  onClick={() => setPermsRaw(p.perms)}
                  className={`px-2 py-0.5 text-[10px] font-medium rounded-full border transition-colors
                    ${permsRaw === p.perms
                      ? 'bg-violet-100 dark:bg-violet-500/20 border-violet-300 dark:border-violet-500/40 text-violet-700 dark:text-violet-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:border-violet-300'}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Source IP</label>
              <input
                type="text" value={ip} onChange={e => setIp(e.target.value)}
                placeholder="blank = 127.0.0.1"
                className="w-full mt-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-violet-500 font-mono text-slate-700 dark:text-slate-300"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Request Time</label>
              <input
                type="datetime-local" value={timeStr} onChange={e => setTimeStr(e.target.value)}
                className="w-full mt-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-violet-500 text-slate-700 dark:text-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Permissions (comma-separated)</label>
            <input
              type="text" value={permsRaw} onChange={e => setPermsRaw(e.target.value)}
              placeholder="fund_transfers:approve, payroll:approve"
              className="w-full mt-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-violet-500 font-mono text-slate-700 dark:text-slate-300"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Toggle checked={mfa} onChange={setMfa} colorClass="bg-violet-500" />
              <span className={`text-xs font-medium ${mfa ? 'text-violet-600 dark:text-violet-400' : 'text-slate-400'}`}>MFA verified</span>
            </div>
            <button
              onClick={runTest} disabled={running}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-500 hover:bg-violet-600 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors"
            >
              {running ? <><RefreshCw className="w-3 h-3 animate-spin" />Running…</> : <><Play className="w-3 h-3" />Run</>}
            </button>
          </div>

          {/* Result */}
          {result && (
            <div className={`rounded-xl border p-4 space-y-3 ${
              result.allowed
                ? 'bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10 border-[var(--pro-azure-100)] dark:border-[var(--pro-azure)]/30'
                : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30'
            }`}>
              <div className="flex items-center gap-2">
                {result.allowed
                  ? <CheckCircle2 className="w-4 h-4 text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
                  : <XSquare      className="w-4 h-4 text-rose-600 dark:text-rose-400" />}
                <span className={`text-sm font-bold ${result.allowed ? 'text-[var(--pro-azure-dark)] dark:text-green-300' : 'text-rose-700 dark:text-rose-300'}`}>
                  {result.allowed ? 'Request ALLOWED' : 'Request DENIED'}
                </span>
              </div>
              <div className="space-y-1.5">
                {result.checks.map((c, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs">
                    {checkIcon(c.result)}
                    <div className="flex-1 min-w-0">
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{c.check}</span>
                      <span className={`ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full font-bold
                        ${c.result === 'pass'    ? 'bg-[var(--pro-azure-100)] dark:bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)]'
                        : c.result === 'fail'    ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-400'
                        :                          'bg-slate-100 dark:bg-slate-700 text-slate-500'}`}>
                        {c.result.toUpperCase()}
                      </span>
                      <p className="mt-0.5 text-slate-500 dark:text-slate-400 break-words">{c.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// PolicyHistoryPanel — timeline with filter tabs + "by you" highlight
// ---------------------------------------------------------------------------
type HistoryFilter = 'all' | 'updates' | 'denials';

export function PolicyHistoryPanel({ companyId }: { companyId?: string }) {
  const { user: authUser } = useAuth();
  const currentUserId = authUser?.id ?? null;

  const [open,   setOpen]   = useState(false);
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const { data = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ['security-policy-history', companyId],
    queryFn: async () => {
      const res = await api.get('/settings/security-policy/history', {
        params: { limit: 50, ...(companyId ? { companyId } : {}) },
      });
      return (res.data?.data ?? []) as Array<{
        id: string;
        action: 'SECURITY_POLICY_UPDATED' | 'ACCESS_DENIED';
        userId: string | null;
        userName: string | null;
        companyId: string | null;
        details: Record<string, unknown>;
        createdAt: string;
      }>;
    },
    enabled: open,
    staleTime: 30_000,
  });

  const filtered = useMemo(() => {
    if (filter === 'updates') return data.filter(e => e.action === 'SECURITY_POLICY_UPDATED');
    if (filter === 'denials') return data.filter(e => e.action === 'ACCESS_DENIED');
    return data;
  }, [data, filter]);

  const updateCount = data.filter(e => e.action === 'SECURITY_POLICY_UPDATED').length;
  const denialCount = data.filter(e => e.action === 'ACCESS_DENIED').length;

  const actionMeta = (action: string) => {
    if (action === 'SECURITY_POLICY_UPDATED')
      return { label: 'Policy updated', color: 'bg-[var(--pro-azure-100)] dark:bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)]', dot: 'bg-[var(--pro-azure-50)]0' };
    if (action === 'ACCESS_DENIED')
      return { label: 'Access denied', color: 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-400', dot: 'bg-rose-500' };
    return { label: action, color: 'bg-slate-100 dark:bg-slate-700 text-slate-500', dot: 'bg-slate-400' };
  };

  const FILTER_TABS: Array<{ id: HistoryFilter; label: string; count: number }> = [
    { id: 'all',     label: 'All',     count: data.length    },
    { id: 'updates', label: 'Updates', count: updateCount    },
    { id: 'denials', label: 'Denials', count: denialCount    },
  ];

  return (
    <div className="ovds-widget-card overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
      >
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Policy History</span>
          <span className="px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 text-[10px] font-bold">AUDIT</span>
          {denialCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
              {denialCount} denied
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {open && (
            <button
              onClick={e => { e.stopPropagation(); refetch(); }}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
              aria-label="Refresh"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
          )}
          {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {open && (
        <div className="border-t border-slate-100 dark:border-slate-800">
          {/* Filter tabs */}
          <div className="flex gap-1 p-3 border-b border-slate-100 dark:border-slate-800">
            {FILTER_TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors
                  ${filter === tab.id
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >
                {tab.label}
                {tab.count > 0 && (
                  <span className={`text-[10px] px-1 rounded-full font-bold
                    ${filter === tab.id ? 'bg-white/20 dark:bg-slate-900/20' : 'bg-slate-200 dark:bg-slate-700 text-slate-500'}`}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="p-4 space-y-2">
              {[1,2,3].map(i => <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center">
              <History className="w-8 h-8 text-slate-200 dark:text-slate-700 mx-auto mb-2" />
              <p className="text-xs text-slate-400">
                {filter === 'all' ? 'No policy events recorded yet.' : `No ${filter} events yet.`}
              </p>
            </div>
          ) : (
            <div className="relative">
              <div className="absolute left-[27px] top-4 bottom-4 w-px bg-slate-200 dark:bg-slate-700" />
              {filtered.map((ev, idx) => {
                const meta         = actionMeta(ev.action);
                const isOwnChange  = !!currentUserId && ev.userId === currentUserId;
                const diff         = ev.action === 'SECURITY_POLICY_UPDATED'
                  ? (ev.details as any)?.diff as Record<string, { from: unknown; to: unknown }> | undefined
                  : undefined;
                const denialReason = ev.action === 'ACCESS_DENIED'
                  ? (ev.details as any)?.reason as string | undefined
                  : undefined;
                const denialPerms  = ev.action === 'ACCESS_DENIED'
                  ? ((ev.details as any)?.permissions as string[] | undefined)
                  : undefined;

                return (
                  <div
                    key={ev.id}
                    className={`flex gap-3 px-4 py-3 transition-colors
                      ${idx < filtered.length - 1 ? 'border-b border-slate-100 dark:border-slate-800/60' : ''}
                      ${isOwnChange ? 'bg-[var(--pro-azure-50)]/40 dark:bg-[var(--pro-azure-50)]0/5' : ''}`}
                  >
                    {/* dot */}
                    <div className="relative z-10 mt-0.5 shrink-0">
                      <div className={`w-4 h-4 rounded-full border-2 border-white dark:border-slate-900 ${meta.dot}`} />
                    </div>
                    {/* content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${meta.color}`}>
                          {meta.label}
                        </span>
                        {ev.userName && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            by{' '}
                            <span className={`font-semibold ${isOwnChange ? 'text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)]' : 'text-slate-700 dark:text-slate-300'}`}>
                              {ev.userName}{isOwnChange ? ' (you)' : ''}
                            </span>
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400 ml-auto shrink-0">
                          {fmtDateTime(new Date(ev.createdAt))}
                        </span>
                      </div>

                      {/* policy diff */}
                      {diff && Object.keys(diff).length > 0 && (
                        <div className="mt-1.5 space-y-1">
                          {Object.entries(diff).map(([field, { from, to }]) => (
                            <div key={field} className="text-[10px] text-slate-600 dark:text-slate-400">
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{field}</span>
                              {': '}
                              <span className="line-through text-rose-400">{JSON.stringify(from)}</span>
                              {' → '}
                              <span className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">{JSON.stringify(to)}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* denial detail */}
                      {denialReason && (
                        <p className="mt-1 text-[10px] text-rose-600 dark:text-rose-400 break-words">{denialReason}</p>
                      )}
                      {denialPerms && denialPerms.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {denialPerms.map(p => (
                            <span key={p} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">{p}</span>
                          ))}
                        </div>
                      )}
                    </div>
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
// AllCompaniesPanel — super-admin: policy health across all tenants
// ---------------------------------------------------------------------------
type AllSortKey = 'name' | 'score' | 'denials';

export function AllCompaniesPanel() {
  const { role } = useRbac();
  const isSuperAdmin = role === 'SPURADMIN' || role === 'SUPERADMIN';
  const [open,    setOpen]    = useState(false);
  const [sortKey, setSortKey] = useState<AllSortKey>('score');
  const [sortAsc, setSortAsc] = useState(true);

  const { data = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ['security-policy-all'],
    queryFn: async () => {
      const res = await api.get('/settings/security-policy/all');
      return (res.data?.data ?? []) as Array<{
        companyId: string;
        companyName: string;
        score: number;
        scoreLabel: 'Strong' | 'Moderate' | 'Weak';
        denialCount: number;
        policy: Record<string, unknown> | null;
        createdAt: string;
      }>;
    },
    enabled: open && isSuperAdmin,
    staleTime: 60_000,
  });

  if (!isSuperAdmin) return null;

  const sorted = useMemo(() => {
    return [...data].sort((a, b) => {
      let diff = 0;
      if (sortKey === 'name')    diff = a.companyName.localeCompare(b.companyName);
      if (sortKey === 'score')   diff = a.score - b.score;
      if (sortKey === 'denials') diff = a.denialCount - b.denialCount;
      return sortAsc ? diff : -diff;
    });
  }, [data, sortKey, sortAsc]);

  const toggleSort = (key: AllSortKey) => {
    if (sortKey === key) setSortAsc(a => !a);
    else { setSortKey(key); setSortAsc(false); }
  };

  const SortIcon = ({ k }: { k: AllSortKey }) =>
    sortKey === k
      ? (sortAsc ? <SortAsc className="w-3 h-3" /> : <SortDesc className="w-3 h-3" />)
      : <SortAsc className="w-3 h-3 opacity-30" />;

  const scoreColor = (s: number) =>
    s >= 70 ? 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]' : s >= 40 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400';
  const scoreBar = (s: number) =>
    s >= 70 ? 'bg-[var(--pro-azure-50)]0' : s >= 40 ? 'bg-amber-500' : 'bg-rose-500';

  return (
    <div className="ovds-widget-card overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">All Companies</span>
          <span className="px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 text-[10px] font-bold">SUPER-ADMIN</span>
          {data.length > 0 && (
            <span className="text-[10px] text-slate-400">{data.length} tenants</span>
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
          {isLoading ? (
            <div className="p-4 space-y-2">
              {[1,2,3,4].map(i => <div key={i} className="h-10 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />)}
            </div>
          ) : data.length === 0 ? (
            <div className="p-8 text-center">
              <Building2 className="w-8 h-8 text-slate-200 dark:text-slate-700 mx-auto mb-2" />
              <p className="text-xs text-slate-400">No companies found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                    <th className="text-left px-4 py-2 font-semibold text-slate-500 dark:text-slate-400">
                      <button onClick={() => toggleSort('name')} className="flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200">
                        Company <SortIcon k="name" />
                      </button>
                    </th>
                    <th className="text-left px-4 py-2 font-semibold text-slate-500 dark:text-slate-400">
                      <button onClick={() => toggleSort('score')} className="flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200">
                        Strength <SortIcon k="score" />
                      </button>
                    </th>
                    <th className="text-left px-4 py-2 font-semibold text-slate-500 dark:text-slate-400 hidden sm:table-cell">Controls</th>
                    <th className="text-left px-4 py-2 font-semibold text-slate-500 dark:text-slate-400">
                      <button onClick={() => toggleSort('denials')} className="flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200">
                        Denials <SortIcon k="denials" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map(c => (
                    <tr key={c.companyId} className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-2.5">
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate block max-w-[160px]" title={c.companyName}>
                          {c.companyName}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div className={`h-1.5 rounded-full ${scoreBar(c.score)}`} style={{ width: `${c.score}%` }} />
                          </div>
                          <span className={`font-bold tabular-nums ${scoreColor(c.score)}`}>{c.score}</span>
                          <span className={`text-[10px] font-medium ${scoreColor(c.score)}`}>{c.scoreLabel}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 hidden sm:table-cell">
                        <div className="flex gap-1">
                          {[
                            { flag: Array.isArray(c.policy?.['ipWhitelist']) && (c.policy!['ipWhitelist'] as string[]).length > 0, title: 'IP Whitelist', short: 'IP' },
                            { flag: !!c.policy?.['allowedHours'],  title: 'Time Window',  short: 'TW' },
                            { flag: !!c.policy?.['mfaRequired'],   title: 'MFA',          short: 'MFA' },
                          ].map(({ flag, title, short }) => (
                            <span key={short} title={title}
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded
                                ${flag
                                  ? 'bg-[var(--pro-azure-100)] dark:bg-[var(--pro-azure-50)]0/20 text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)]'
                                  : 'bg-slate-100 dark:bg-slate-700 text-slate-400 line-through opacity-50'}`}>
                              {short}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        {c.denialCount > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                            <AlertTriangle className="w-3 h-3" />{c.denialCount}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// RoleHierarchyPanel — live role tree with ABAC enforcement status per role
// ---------------------------------------------------------------------------

type HierarchyRole = {
  role: string;
  label: string;
  description: string;
  weight: number;
  group: string;
  permissionCount: number;
  sensitiveCount: number;
  parentRole: string | null;
  childRoles: string[];
  isSuperBypass: boolean;
  isDevBypass: boolean;
  abac: { exempt: boolean; ipCheck: boolean; timeCheck: boolean; mfaCheck: boolean; crossTenantExempt: boolean };
  permissions?: string[];
};

export type HierarchyData = {
  roles: HierarchyRole[];
  groups: Record<string, { label: string; roles: string[]; avgScore: number }>;
  policy: { ipActive: boolean; timeActive: boolean; mfaActive: boolean; extraPerms: string[] };
};

export const GROUP_CONFIG: Record<string, { label: string; color: string }> = {
  system:      { label: 'System & Security',  color: 'text-rose-500'   },
  operations:  { label: 'Operations & HR',    color: 'text-slate-500'  },
  finance:     { label: 'Finance & Treasury', color: 'text-[var(--pro-azure)]' },
  sales:       { label: 'Sales',              color: 'text-sky-500'    },
  purchases:   { label: 'Purchases',          color: 'text-amber-500'  },
  audit:       { label: 'Audit & Compliance', color: 'text-amber-600'  },
  crm:         { label: 'CRM & External',     color: 'text-rose-400'   },
  operational: { label: 'Operational',        color: 'text-lime-600'   },
  other:       { label: 'Other',              color: 'text-slate-400'  },
};

export const WEIGHT_COLOR = (w: number) =>
  w >= 150 ? 'text-rose-500'   :
  w >= 80  ? 'text-amber-500'  :
  w >= 40  ? 'text-[var(--pro-azure)]':
             'text-slate-400';

export const WEIGHT_BAR = (w: number) =>
  w >= 150 ? 'bg-rose-500'    :
  w >= 80  ? 'bg-amber-500'   :
  w >= 40  ? 'bg-[var(--pro-azure-50)]0' :
             'bg-slate-400';

