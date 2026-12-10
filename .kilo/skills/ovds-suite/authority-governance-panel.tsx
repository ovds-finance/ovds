// Reference Slice: packages/features/external-auditor-governance/src/external-auditorGovernancePanel.tsx
// Consumed by: apps/external-auditor (Port 4203) — Regulatory external-auditor Admin Panel
// Rules:
//   - Strict portal isolation: query keys scoped to ['external-auditor', tenantId, ...]
//   - All payloads & responses validated via @ovds/contracts (Zod)
//   - Styling exclusively via Tailwind CSS + @ovds/design-tokens CSS variables
//   - Sensitive governance actions (tax-rate schedules, certificate revocation, system freeze)
//     require Idempotency-Key headers and step-up authorization tokens

import React, { useState } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { z } from 'zod';

// ---------------------------------------------------------------------------
// 1. Zod Schemas (Import from @ovds/contracts in production)
// ---------------------------------------------------------------------------

export const TaxSchedulePolicySchema = z.object({
  id: z.string().uuid(),
  taxType: z.enum(['VAT', 'WHT', 'TOT', 'PIT', 'BIT', 'DRRF']),
  policyCode: z.string(),
  ratePercent: z.string().regex(/^\d+\.\d{4}$/),
  effectiveFrom: z.string().datetime(),
  status: z.enum(['ACTIVE', 'SCHEDULED', 'SUPERSEDED']),
  approvedByOfficerId: z.string().uuid(),
});

export const external-auditorControlItemSchema = z.object({
  id: z.string().uuid(),
  controlCategory: z.enum([
    'TAX_RATE_SCHEDULE',
    'SIGNING_CERT_REVOCATION',
    'BANK_GATEWAY_SUSPENSION',
    'MODULE_APP_PROVISIONING',
  ]),
  targetIdentifier: z.string(),
  summary: z.string(),
  riskLevel: z.enum(['STANDARD', 'ELEVATED', 'CRITICAL']),
  status: z.enum(['PENDING_DUAL_APPROVAL', 'ENFORCED', 'REVOKED']),
  requestedBy: z.string(),
  requestedAt: z.string().datetime(),
});

export const external-auditorControlQueueSchema = z.object({
  items: z.array(external-auditorControlItemSchema),
  activePolicies: z.array(TaxSchedulePolicySchema),
  totalPending: z.number().int().nonnegative(),
});

export const EnforceGovernanceActionSchema = z.object({
  controlId: z.string().uuid(),
  decision: z.enum(['APPROVE_AND_ENFORCE', 'REJECT']),
  regulatoryCitation: z.string().min(6).max(300),
  stepUpToken: z.string().min(16),
});

export type external-auditorControlQueue = z.infer<typeof external-auditorControlQueueSchema>;
export type EnforceGovernanceActionInput = z.infer<
  typeof EnforceGovernanceActionSchema
>;

// ---------------------------------------------------------------------------
// 2. Portal-Scoped TanStack Query Key Factory ('external-auditor')
// ---------------------------------------------------------------------------

export const external-auditorGovernanceKeys = {
  all: ['external-auditor'] as const,
  tenant: (tenantId: string) =>
    [...external-auditorGovernanceKeys.all, tenantId] as const,
  queue: (tenantId: string, category: string) =>
    [...external-auditorGovernanceKeys.tenant(tenantId), 'governance-queue', category] as const,
};

// ---------------------------------------------------------------------------
// 3. Typed API Client & Hooks
// ---------------------------------------------------------------------------

async function fetchexternal-auditorGovernanceQueue(
  tenantId: string,
  category: string,
  accessToken: string,
): Promise<external-auditorControlQueue> {
  const params = new URLSearchParams({ category });
  const response = await fetch(`/api/v1/external-auditor/governance?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'X-Tenant-ID': tenantId,
      'X-Portal-Context': 'external-auditor',
    },
  });

  if (!response.ok) {
    throw new Error(`external-auditor governance query failed (${response.status})`);
  }

  return external-auditorControlQueueSchema.parse(await response.json());
}

export function useexternal-auditorGovernanceQueue(
  tenantId: string,
  category: string,
  accessToken: string,
): UseQueryResult<external-auditorControlQueue, Error> {
  return useQuery({
    queryKey: external-auditorGovernanceKeys.queue(tenantId, category),
    queryFn: () => fetchexternal-auditorGovernanceQueue(tenantId, category, accessToken),
    enabled: Boolean(tenantId && accessToken),
    staleTime: 15_000,
  });
}

export function useEnforceGovernanceAction(
  tenantId: string,
  accessToken: string,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: EnforceGovernanceActionInput) => {
      const validated = EnforceGovernanceActionSchema.parse(input);
      const idempotencyKey = `auth-gov-${validated.controlId}-${validated.decision}`;

      const response = await fetch(
        `/api/v1/external-auditor/governance/${validated.controlId}/enforce`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
            'X-Tenant-ID': tenantId,
            'X-Portal-Context': 'external-auditor',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify(validated),
        },
      );

      if (!response.ok) {
        throw new Error(`Governance enforcement failed (${response.status})`);
      }

      return external-auditorControlItemSchema.parse(await response.json());
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: external-auditorGovernanceKeys.tenant(tenantId),
      });
    },
  });
}

// ---------------------------------------------------------------------------
// 4. Component (Design-Token Styled)
// ---------------------------------------------------------------------------

export interface external-auditorGovernancePanelProps {
  tenantId: string;
  accessToken: string;
}

export const external-auditorGovernancePanel: React.FC<external-auditorGovernancePanelProps> = ({
  tenantId,
  accessToken,
}) => {
  const [category, setCategory] = useState<string>('ALL');
  const [selectedControlId, setSelectedControlId] = useState<string | null>(null);
  const [regulatoryCitation, setRegulatoryCitation] = useState<string>('');
  const [stepUpToken, setStepUpToken] = useState<string>('');

  const { data, isLoading, isError, error } = useexternal-auditorGovernanceQueue(
    tenantId,
    category,
    accessToken,
  );
  const enforceMutation = useEnforceGovernanceAction(tenantId, accessToken);

  if (isLoading) {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-6 text-sm text-[var(--color-text-muted)]">
        Loading Regulatory external-auditor governance controls...
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="rounded-[var(--radius-md)] border border-[var(--color-status-danger)] bg-[var(--color-surface-danger-subtle)] p-4 text-sm text-[var(--color-status-danger)]"
      >
        {error.message}
      </div>
    );
  }

  const handleEnforce = (decision: 'APPROVE_AND_ENFORCE' | 'REJECT') => {
    if (!selectedControlId || regulatoryCitation.trim().length < 6 || stepUpToken.trim().length < 16) {
      return;
    }

    enforceMutation.mutate(
      {
        controlId: selectedControlId,
        decision,
        regulatoryCitation: regulatoryCitation.trim(),
        stepUpToken: stepUpToken.trim(),
      },
      {
        onSuccess: () => {
          setSelectedControlId(null);
          setRegulatoryCitation('');
          setStepUpToken('');
        },
      },
    );
  };

  return (
    <section className="space-y-6 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-6 shadow-[var(--shadow-sm)]">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Regulatory external-auditor Control &amp; Policy Governance
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            Dual-approval enforcement for national tax schedules, signing certificates, and gateway controls
          </p>
        </div>

        <select
          aria-label="Filter governance category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-card)] px-3 py-1.5 text-sm text-[var(--color-text-primary)]"
        >
          <option value="ALL">All Controls ({data?.totalPending ?? 0})</option>
          <option value="TAX_RATE_SCHEDULE">Tax Rate Schedules</option>
          <option value="SIGNING_CERT_REVOCATION">Signing Cert Revocations</option>
          <option value="BANK_GATEWAY_SUSPENSION">Bank Gateway Suspensions</option>
          <option value="MODULE_APP_PROVISIONING">ModuleApp Provisioning</option>
        </select>
      </header>

      {/* Active Tax Engine Schedules */}
      <div className="grid gap-3 sm:grid-cols-3">
        {data?.activePolicies.map((policy) => (
          <div
            key={policy.id}
            className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-3"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-text-primary)]">
              <span>{policy.taxType} · {policy.policyCode}</span>
              <span className="font-mono text-[var(--color-brand-primary)]">
                {policy.ratePercent}%
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
              Effective: {new Date(policy.effectiveFrom).toLocaleDateString()}
            </p>
          </div>
        ))}
      </div>

      {/* Dual-Approval Queue */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--color-border-subtle)] text-xs uppercase text-[var(--color-text-muted)]">
              <th className="py-2.5 pr-4">Category</th>
              <th className="py-2.5 pr-4">Target</th>
              <th className="py-2.5 pr-4">Risk</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border-subtle)]">
            {data?.items.map((item) => (
              <tr key={item.id}>
                <td className="py-3 pr-4 font-mono text-xs text-[var(--color-text-primary)]">
                  {item.controlCategory}
                </td>
                <td className="py-3 pr-4 text-xs text-[var(--color-text-primary)]">
                  <div className="font-semibold">{item.targetIdentifier}</div>
                  <div className="text-[var(--color-text-muted)]">{item.summary}</div>
                </td>
                <td className="py-3 pr-4">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      item.riskLevel === 'CRITICAL'
                        ? 'bg-[var(--color-surface-danger-subtle)] text-[var(--color-status-danger)]'
                        : 'bg-[var(--color-surface-warning-subtle)] text-[var(--color-status-warning)]'
                    }`}
                  >
                    {item.riskLevel}
                  </span>
                </td>
                <td className="py-3 pr-4 text-xs text-[var(--color-text-muted)]">
                  {item.status}
                </td>
                <td className="py-3 text-right">
                  {item.status === 'PENDING_DUAL_APPROVAL' && (
                    <button
                      type="button"
                      onClick={() => setSelectedControlId(item.id)}
                      className="rounded-[var(--radius-sm)] bg-[var(--color-brand-primary)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-on-brand)] hover:opacity-90"
                    >
                      Review &amp; Sign
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedControlId && (
        <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-card)] p-4">
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
            Dual-Authorization Sign-Off ({selectedControlId})
          </h3>
          <input
            type="text"
            value={regulatoryCitation}
            onChange={(e) => setRegulatoryCitation(e.target.value)}
            placeholder="Proclamation / Directive reference (min 6 chars)..."
            className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-2.5 text-sm text-[var(--color-text-primary)]"
          />
          <input
            type="password"
            value={stepUpToken}
            onChange={(e) => setStepUpToken(e.target.value)}
            placeholder="Hardware MFA / Step-Up Authorization Token..."
            className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-2.5 font-mono text-sm text-[var(--color-text-primary)]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => handleEnforce('REJECT')}
              disabled={enforceMutation.isPending}
              className="rounded-[var(--radius-sm)] border border-[var(--color-status-danger)] px-3 py-1.5 text-xs font-medium text-[var(--color-status-danger)]"
            >
              Reject Request
            </button>
            <button
              type="button"
              onClick={() => handleEnforce('APPROVE_AND_ENFORCE')}
              disabled={
                enforceMutation.isPending ||
                regulatoryCitation.trim().length < 6 ||
                stepUpToken.trim().length < 16
              }
              className="rounded-[var(--radius-sm)] bg-[var(--color-brand-primary)] px-4 py-1.5 text-xs font-medium text-[var(--color-text-on-brand)] disabled:opacity-50"
            >
              {enforceMutation.isPending ? 'Enforcing...' : 'Approve & Enforce Policy'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

