/* eslint-disable */
// Extracted from RolePermissions.tsx
// Exports: RoleBadge, RiskBadge, MfaBadge, PermChip

import { ROLE_METADATA } from '../../../rbac';
import type { AppRole, Permission } from '../../../rbac';
import { isSensitivePerm, permRiskColor, riskBg, riskColor } from './rbac-data';
import { Fingerprint, Gauge, Star } from 'lucide-react';
export function RoleBadge({ role }: { role: AppRole }) {
  const meta = ROLE_METADATA[role];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${meta.color.badge}`}>
      {meta.label}
    </span>
  );
}

export function RiskBadge({ score }: { score: number }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border ${riskBg(score)} ${riskColor(score)}`}>
      <Gauge className="w-3 h-3" />
      {score}
    </span>
  );
}

export function MfaBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium bg-[var(--pro-azure-50)]0/15 text-[var(--pro-azure)] dark:text-green-300 border border-slate-200">
      <Fingerprint className="w-3 h-3" />
      MFA
    </span>
  );
}

export function PermChip({ perm, showMfa }: { perm: Permission; showMfa?: boolean }) {
  const sensitive = isSensitivePerm(perm);
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono ${permRiskColor(perm)}`}>
      {sensitive && <Star className="w-2.5 h-2.5 text-yellow-400" />}
      {perm}
      {showMfa && <MfaBadge />}
    </span>
  );
}


// -----------------------------------------------------------------------------
// By-Role View
// -----------------------------------------------------------------------------

