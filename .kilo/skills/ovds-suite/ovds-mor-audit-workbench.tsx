/**
 * Example Specialized Feature Slice: Ministry of Revenue Officer Audit & Compliance Workbench
 * Target App: `apps/ovds-mor` (Port 4201)
 * Package Location: `packages/features/compliance-audit/src/lib/MorAuditWorkbench.tsx`
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
// Replace with generated schema from '@ovds/contracts'
// import { FiscalAuditCaseSchema, AuditDecisionInputSchema } from '@ovds/contracts';

const FiscalAuditCaseSchema = z.object({
  id: z.string().uuid(),
  tin: z.string().min(10).max(13),
  taxpayerName: z.string(),
  taxType: z.enum(['VAT', 'WHT', 'TOT', 'PIT', 'BIT', 'DRRF']),
  periodCode: z.string(),
  declaredAmountCents: z.number().int(),
  assessedVarianceCents: z.number().int(),
  offlineSyncFlagged: z.boolean(),
  status: z.enum(['PENDING_REVIEW', 'FIELD_AUDIT', 'CLEARED', 'ASSESSMENT_ISSUED']),
});

const AuditDecisionInputSchema = z.object({
  caseId: z.string().uuid(),
  decision: z.enum(['CLEARED', 'FIELD_AUDIT', 'ASSESSMENT_ISSUED']),
  officerNote: z.string().min(10, 'Provide an official audit justification (min 10 chars)'),
});

export type FiscalAuditCase = z.infer<typeof FiscalAuditCaseSchema>;
export type AuditDecisionInput = z.infer<typeof AuditDecisionInputSchema>;

// Strictly scoped to `ovds-mor` (Port 4201) so officer cache never collides with `portal` (4200)
export const morAuditKeys = {
  all: ['ovds-mor', 'compliance-audit'] as const,
  queue: (officerRegion: string, taxFilter: string) =>
    [...morAuditKeys.all, 'queue', officerRegion, taxFilter] as const,
};

function formatEtbFromCents(cents: number): string {
  return new Intl.NumberFormat('en-ET', {
    style: 'currency',
    currency: 'ETB',
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

export interface MorAuditWorkbenchProps {
  officerRegion: string;
  apiBaseUrl?: string;
}

export function MorAuditWorkbench({
  officerRegion,
  apiBaseUrl = '/api/v1/compliance',
}: MorAuditWorkbenchProps) {
  const [taxFilter, setTaxFilter] = useState<string>('ALL');
  const [selectedCase, setSelectedCase] = useState<FiscalAuditCase | null>(null);
  const [officerNote, setOfficerNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const casesQuery = useQuery({
    queryKey: morAuditKeys.queue(officerRegion, taxFilter),
    queryFn: async () => {
      const params = new URLSearchParams({ region: officerRegion, taxType: taxFilter });
      const res = await fetch(`${apiBaseUrl}/audit-cases?${params.toString()}`, {
        credentials: 'include',
        headers: { 'X-OVDS-Portal': 'ovds-mor' },
      });
      if (!res.ok) throw new Error(`Failed to fetch MoR audit queue (${res.status})`);
      return z.array(FiscalAuditCaseSchema).parse(await res.json());
    },
  });

  const decisionMutation = useMutation({
    mutationFn: async (rawPayload: AuditDecisionInput) => {
      const payload = AuditDecisionInputSchema.parse(rawPayload);
      const res = await fetch(`${apiBaseUrl}/audit-cases/${payload.caseId}/decision`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-OVDS-Portal': 'ovds-mor',
          'Idempotency-Key': `mor-audit-${payload.caseId}-${payload.decision}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Unable to record official audit decision');
      return FiscalAuditCaseSchema.parse(await res.json());
    },
    onSuccess: () => {
      setSelectedCase(null);
      setOfficerNote('');
      setValidationError(null);
      queryClient.invalidateQueries({ queryKey: morAuditKeys.all });
    },
  });

  const handleDecision = (decision: AuditDecisionInput['decision']) => {
    if (!selectedCase) return;
    const parsed = AuditDecisionInputSchema.safeParse({
      caseId: selectedCase.id,
      decision,
      officerNote,
    });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid audit input');
      return;
    }
    setValidationError(null);
    decisionMutation.mutate(parsed.data);
  };

  return (
    <section className="space-y-6 p-6 bg-[var(--ovds-surface-default)] text-[var(--ovds-text-primary)] rounded-[var(--ovds-radius-lg)] border border-[var(--ovds-border-subtle)]">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--ovds-border-subtle)] pb-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ovds-brand-primary)]">
            Ministry of Revenue Officer Console · Region {officerRegion}
          </span>
          <h1 className="text-xl font-semibold">Taxpayer Compliance & Variance Queue</h1>
        </div>

        <select
          value={taxFilter}
          onChange={(e) => setTaxFilter(e.target.value)}
          aria-label="Filter by tax regime"
          className="rounded-[var(--ovds-radius-md)] border border-[var(--ovds-border-strong)] bg-[var(--ovds-surface-elevated)] px-3 py-1.5 text-sm"
        >
          <option value="ALL">All Tax Regimes</option>
          <option value="VAT">VAT (Value Added Tax)</option>
          <option value="WHT">WHT (Withholding Tax)</option>
          <option value="TOT">TOT (Turnover Tax)</option>
          <option value="BIT">BIT (Business Income Tax)</option>
          <option value="DRRF">DRRF (Digital Receipt Fee)</option>
        </select>
      </header>

      {casesQuery.isLoading && (
        <p className="text-sm text-[var(--ovds-text-muted)]">Loading assigned taxpayer cases...</p>
      )}

      {casesQuery.isError && (
        <div role="alert" className="p-3 rounded-[var(--ovds-radius-md)] bg-[var(--ovds-status-danger-bg)] text-[var(--ovds-status-danger-fg)] text-sm">
          {(casesQuery.error as Error).message}
        </div>
      )}

      {casesQuery.data && (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--ovds-border-subtle)] text-[var(--ovds-text-muted)]">
                <th className="py-2.5 pr-4">TIN</th>
                <th className="py-2.5 pr-4">Taxpayer</th>
                <th className="py-2.5 pr-4">Regime</th>
                <th className="py-2.5 pr-4">Period</th>
                <th className="py-2.5 pr-4">Declared (ETB)</th>
                <th className="py-2.5 pr-4">Variance (ETB)</th>
                <th className="py-2.5 pr-4">Sync Flag</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ovds-border-subtle)]">
              {casesQuery.data.map((row) => (
                <tr key={row.id} className="hover:bg-[var(--ovds-surface-hover)]">
                  <td className="py-2.5 pr-4 font-mono text-xs">{row.tin}</td>
                  <td className="py-2.5 pr-4 font-medium">{row.taxpayerName}</td>
                  <td className="py-2.5 pr-4">{row.taxType}</td>
                  <td className="py-2.5 pr-4">{row.periodCode}</td>
                  <td className="py-2.5 pr-4">{formatEtbFromCents(row.declaredAmountCents)}</td>
                  <td className="py-2.5 pr-4 font-semibold text-[var(--ovds-status-warning-fg)]">
                    {formatEtbFromCents(row.assessedVarianceCents)}
                  </td>
                  <td className="py-2.5 pr-4">
                    {row.offlineSyncFlagged ? 'Offline Drift' : 'Verified'}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCase(row);
                        setValidationError(null);
                      }}
                      className="px-3 py-1 text-xs font-medium rounded-[var(--ovds-radius-md)] bg-[var(--ovds-brand-primary)] text-[var(--ovds-brand-on-primary)]"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedCase && (
        <div className="p-4 rounded-[var(--ovds-radius-md)] border border-[var(--ovds-border-strong)] bg-[var(--ovds-surface-elevated)] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              Audit Determination — {selectedCase.taxpayerName} (TIN: {selectedCase.tin})
            </h2>
            <button
              type="button"
              onClick={() => setSelectedCase(null)}
              className="text-xs text-[var(--ovds-text-muted)]"
            >
              Close
            </button>
          </div>

          <textarea
            rows={3}
            value={officerNote}
            onChange={(e) => setOfficerNote(e.target.value)}
            placeholder="Record statutory audit findings, receipt hash discrepancy notes, or assessment basis..."
            className="w-full rounded-[var(--ovds-radius-md)] border border-[var(--ovds-border-strong)] p-2.5 text-sm bg-[var(--ovds-surface-default)]"
          />

          {validationError && (
            <p className="text-xs text-[var(--ovds-status-danger-fg)]">{validationError}</p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={decisionMutation.isPending}
              onClick={() => handleDecision('CLEARED')}
              className="px-3 py-1.5 text-xs font-medium rounded-[var(--ovds-radius-md)] border border-[var(--ovds-border-strong)]"
            >
              Clear Return
            </button>
            <button
              type="button"
              disabled={decisionMutation.isPending}
              onClick={() => handleDecision('FIELD_AUDIT')}
              className="px-3 py-1.5 text-xs font-medium rounded-[var(--ovds-radius-md)] bg-[var(--ovds-status-warning-bg)] text-[var(--ovds-status-warning-fg)]"
            >
              Escalate to Field Audit
            </button>
            <button
              type="button"
              disabled={decisionMutation.isPending}
              onClick={() => handleDecision('ASSESSMENT_ISSUED')}
              className="px-3 py-1.5 text-xs font-medium rounded-[var(--ovds-radius-md)] bg-[var(--ovds-status-danger-bg)] text-[var(--ovds-status-danger-fg)]"
            >
              Issue Tax Assessment
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
