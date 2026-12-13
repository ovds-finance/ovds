/**
 * IFRS module hooks — IFRS 9 ECL, gap analysis, applicable standards,
 * and IFRS for SMEs simplifications.
 *
 * Maps to the AABE guide technical modules:
 *   Module A → IFRS 15 (analyzeIfrs15Contract — already in ifrsApi.ts)
 *   Module B → IFRS 16 (generateLeaseAmortisationSchedule — already in ovds-ifrs controller)
 *   Module C → IFRS 9 ECL (useIfrs9EclMatrix — NEW)
 *   Module D → IFRS for SMEs simplifications (useSmeSimplifcations — NEW)
 *   Section 4 → Gap analysis (useIfrsGapAnalysis — NEW)
 */
import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';

import type {
  EclProvisionMatrix,
  IfrsGapAnalysis,
  IfrsStandardApplicability,
  SmePolicySimplification,
  GapStatus,
} from '@ovds/shared';

import { useFetchQuery } from './useFetchQuery';
import api from '../services/api';

export type {
  EclProvisionMatrix,
  IfrsGapAnalysis,
  IfrsStandardApplicability,
  SmePolicySimplification,
  GapStatus,
} from '@ovds/shared';

// ── Module C: IFRS 9 ECL ──────────────────────────────────────────────────────

/**
 * Fetch the IFRS 9 ECL provision matrix for a company from live AR aging data.
 *
 * Returns the full matrix including:
 *   - Per-bucket lines with Stage 1/2/3 and ECL amounts
 *   - Tax-deductible vs non-deductible split (Ethiopian tax rules)
 *   - IAS 12 DTA on non-deductible provisions (30% BIT rate)
 *   - Stage summary for IFRS 7.35H disclosure
 *   - Suggested Adjusting Journal Entry
 */
export function useIfrs9EclMatrix(companyId?: string, asOfDate?: string) {
  const q = new URLSearchParams();
  if (companyId) q.set('companyId', companyId);
  if (asOfDate)  q.set('date', asOfDate);
  const result = useFetchQuery<EclProvisionMatrix & {
    stageSummary: Array<{
      stage: string; label: string; description: string;
      lineCount: number; totalOutstanding: number;
      totalEclProvision: number; effectiveLossRate: number;
    }>;
    journalEntry: {
      description: string;
      lines: Array<{ account: string; debit: number; credit: number; note: string }>;
      standardRef: string;
    };
    ifrsReference: string;
    approach: string;
  }>(
    `/ovds/reports/ecl${q.toString() ? `?${q}` : ''}`,
    { deps: [companyId, asOfDate], staleTime: 120_000 },
  );
  return { ...result, matrix: result.data ?? null };
}

// ── Section 4: Gap analysis ───────────────────────────────────────────────────

/**
 * Fetch the IFRS gap analysis checklist for a company.
 * Items are pre-populated based on the company's current AABE tier.
 * Previously-saved item statuses are merged in.
 */
export function useIfrsGapAnalysis(companyId?: string) {
  const result = useFetchQuery<IfrsGapAnalysis>(
    companyId ? `/settings/aabe/gap-analysis?companyId=${companyId}` : '',
    { enabled: !!companyId, deps: [companyId], staleTime: 30_000 },
  );
  return { ...result, gapAnalysis: result.data ?? null };
}

/**
 * Mutation hook: update the status of one gap item.
 */
export function useUpdateGapItemStatus(companyId: string) {
  const [loading, setLoading] = useState(false);

  const update = useCallback(async (
    itemId: string,
    status: GapStatus,
  ): Promise<IfrsGapAnalysis | null> => {
    setLoading(true);
    try {
      const res = await api.patch(`/settings/aabe/gap-analysis/${itemId}`, { companyId, status });
      const data: IfrsGapAnalysis = res.data?.data ?? res.data;
      toast.success(`Gap item marked as ${status.replace(/_/g, ' ').toLowerCase()}`);
      return data;
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed to update gap item');
      return null;
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  return { update, loading };
}

// ── Applicable standards ──────────────────────────────────────────────────────

/**
 * Fetch which IFRS/IPSAS standards apply for the company's current AABE tier.
 */
export function useApplicableIfrsStandards(companyId?: string) {
  const result = useFetchQuery<IfrsStandardApplicability[]>(
    companyId ? `/settings/aabe/applicable-standards?companyId=${companyId}` : '',
    {
      enabled: !!companyId,
      deps: [companyId],
      select: (d) => Array.isArray(d) ? d : [],
    },
  );
  return { ...result, standards: result.data ?? [] };
}

// ── Module D: IFRS for SMEs simplifications ───────────────────────────────────

/**
 * Fetch the IFRS for SMEs policy simplification rules (Module D of AABE guide).
 * These are static — no companyId needed.
 */
export function useSmeSimplifications() {
  const result = useFetchQuery<SmePolicySimplification[]>(
    '/settings/aabe/sme-simplifications',
    {
      staleTime: Infinity, // static data
      select: (d) => Array.isArray(d) ? d : [],
    },
  );
  return { ...result, simplifications: result.data ?? [] };
}
