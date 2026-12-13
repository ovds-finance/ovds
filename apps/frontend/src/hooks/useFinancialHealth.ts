/**
 * Financial health hooks — composite KPI score and diagnostics.
 *
 * Backed by GET /ovds/reports/health-score which computes:
 *   Liquidity    : Current Ratio, Quick Ratio
 *   Profitability: Gross Margin
 *   Efficiency   : Days Sales Outstanding (DSO)
 *   Cash Flow    : Cash Conversion Ratio
 *   Growth       : Rule of 40
 *
 * Thresholds follow the finance-health skill benchmarks:
 *   Current Ratio   HEALTHY > 1.5x  WATCHLIST 1.0–1.5x  CRITICAL < 1.0x
 *   Quick Ratio     HEALTHY > 1.2x  WATCHLIST 0.8–1.2x  CRITICAL < 0.8x
 *   Gross Margin    HEALTHY > 70%   WATCHLIST 55–70%    CRITICAL < 55%
 *   DSO             HEALTHY < 35d   WATCHLIST 35–55d    CRITICAL > 55d
 *   Cash Conversion HEALTHY > 85%   WATCHLIST 60–85%    CRITICAL < 60%
 *   Rule of 40      HEALTHY ≥ 40%   WATCHLIST 25–39%    CRITICAL < 25%
 */
import type { FinancialHealthScore } from '@ovds/shared';

import { useFetchQuery } from './useFetchQuery';

export type { FinancialHealthScore } from '@ovds/shared';
export type { FinancialKpi, FinancialHealthStatus } from '@ovds/shared';

/**
 * Fetch the composite financial health score for a company.
 * Refreshes every 60 seconds by default.
 *
 * @example
 * const { healthScore, loading } = useFinancialHealth(companyId);
 * // healthScore.grade → 'A' | 'B' | 'C' | 'D' | 'F'
 * // healthScore.kpis  → per-pillar breakdown
 * // healthScore.topRisks → top 3 actionable risks
 */
export function useFinancialHealth(companyId?: string) {
  const result = useFetchQuery<FinancialHealthScore>(
    companyId
      ? `/ovds/reports/health-score?companyId=${companyId}`
      : '/ovds/reports/health-score',
    {
      deps: [companyId],
      staleTime: 60_000,
    },
  );
  return { ...result, healthScore: result.data ?? null };
}

/**
 * Convenience hook returning only the grade and overall score.
 * Useful for lightweight badge displays.
 */
export function useFinancialGrade(companyId?: string): {
  grade: FinancialHealthScore['grade'];
  overall: number;
  status: FinancialHealthScore['status'] | null;
  loading: boolean;
} {
  const { healthScore, loading } = useFinancialHealth(companyId);
  return {
    grade:   healthScore?.grade   ?? 'N/A',
    overall: healthScore?.overall ?? 0,
    status:  healthScore?.status  ?? null,
    loading,
  };
}
