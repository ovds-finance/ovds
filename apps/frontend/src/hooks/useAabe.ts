/**
 * AABE hooks — entity tier classification and practitioner licensing.
 *
 * Directive No. 804/2013  — entity tiers, filing deadlines.
 * Directive No. 1096/2025 — practitioner license categories and renewal.
 */
import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';

import type {
  AabeClassificationInput,
  AabeClassificationResult,
  AabeLicenseRecord,
  AabeLicenseCategory,
  AabeRenewalChecklist,
} from '@ovds/shared';

import { useFetchQuery } from './useFetchQuery';
import api from '../services/api';

// ── Tier classification ────────────────────────────────────────────────────────

/**
 * Fetch the last-persisted AABE classification for a company.
 */
export function useAabeClassification(companyId?: string) {
  const result = useFetchQuery<{
    input: AabeClassificationInput;
    result: AabeClassificationResult;
    classifiedAt: string;
  } | null>(
    companyId ? `/settings/aabe/classification?companyId=${companyId}` : '',
    { enabled: !!companyId, deps: [companyId] },
  );
  return { ...result, classification: result.data ?? null };
}

/**
 * Fetch the quick tier string (TIER_1 / TIER_2 / TIER_3 / MICRO).
 */
export function useAabeTier(companyId?: string) {
  const result = useFetchQuery<{ tier: string | null }>(
    companyId ? `/settings/aabe/tier?companyId=${companyId}` : '',
    { enabled: !!companyId, deps: [companyId] },
  );
  return { ...result, tier: result.data?.tier ?? null };
}

/**
 * IFRS readiness dashboard enriched with the real AABE tier and required
 * standard codes per Directive 804/2013.
 */
export function useAabeReadiness(companyId?: string) {
  const result = useFetchQuery<{
    score: number;
    grade: string;
    tier: string;
    tierLabel: string;
    applicableStandard: string;
    requiredStandardCodes: string[];
    activeStandards: number;
    totalRequired: number;
    checks: Array<{ id: string; label: string; status: 'ok' | 'warn' | 'pending'; detail: string }>;
    classifiedAt?: string;
  }>(
    companyId ? `/settings/aabe/readiness?companyId=${companyId}` : '',
    { enabled: !!companyId, deps: [companyId] },
  );
  return { ...result, readiness: result.data ?? null };
}

/**
 * Mutation hook: classify the company's AABE tier.
 * On success, invalidates `useAabeClassification` and `useAabeReadiness` for
 * the same company.
 */
export function useClassifyAabeTier(companyId: string) {
  const [loading, setLoading] = useState(false);

  const classify = useCallback(async (input: AabeClassificationInput): Promise<AabeClassificationResult | null> => {
    setLoading(true);
    try {
      const res = await api.post('/settings/aabe/classify', { companyId, ...input });
      const result: AabeClassificationResult = res.data?.data ?? res.data;
      toast.success(`Classified as ${result.tierLabel}`);
      return result;
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Classification failed');
      return null;
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  return { classify, loading };
}

// ── Practitioner licenses ──────────────────────────────────────────────────────

/**
 * Fetch all AABE practitioner license records for a company.
 */
export function useAabeLicenses(companyId?: string, category?: AabeLicenseCategory) {
  const q = new URLSearchParams();
  if (companyId) q.set('companyId', companyId);
  if (category) q.set('category', category);
  const result = useFetchQuery<AabeLicenseRecord[]>(
    companyId ? `/settings/aabe/licenses?${q}` : '',
    { enabled: !!companyId, deps: [companyId, category], select: (d) => Array.isArray(d) ? d : [] },
  );
  return { ...result, licenses: result.data ?? [] };
}

/**
 * Mutation hook: create or update a practitioner license record.
 */
export function useUpsertAabeLicense(companyId: string) {
  const [loading, setLoading] = useState(false);

  const upsert = useCallback(async (dto: Partial<AabeLicenseRecord> & { category: AabeLicenseCategory }): Promise<AabeLicenseRecord | null> => {
    setLoading(true);
    try {
      const res = await api.post('/settings/aabe/licenses', { companyId, ...dto });
      const record: AabeLicenseRecord = res.data?.data ?? res.data;
      toast.success('License record saved');
      return record;
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed to save license');
      return null;
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  return { upsert, loading };
}

/**
 * Mutation hook: delete a license record.
 */
export function useDeleteAabeLicense(companyId: string) {
  const [loading, setLoading] = useState(false);

  const remove = useCallback(async (licenseId: string): Promise<boolean> => {
    setLoading(true);
    try {
      await api.delete(`/settings/aabe/licenses/${licenseId}?companyId=${companyId}`);
      toast.success('License removed');
      return true;
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed to remove license');
      return false;
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  return { remove, loading };
}

/**
 * Mutation hook: check license annual renewal readiness per Directive 1096/2025.
 */
export function useAabeLicenseRenewalCheck(companyId: string) {
  const [loading, setLoading] = useState(false);

  const check = useCallback(async (
    licenseId: string,
    checklist: AabeRenewalChecklist,
  ): Promise<{ ready: boolean; failedItems: string[]; licenseId: string } | null> => {
    setLoading(true);
    try {
      const res = await api.post(`/settings/aabe/licenses/${licenseId}/renewal-check`, { companyId, checklist });
      return res.data?.data ?? res.data;
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Renewal check failed');
      return null;
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  return { check, loading };
}
