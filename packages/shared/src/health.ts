import { ovdsSummary } from './ovds/ovds.types';

export interface HealthScoreComponent {
  label: string;
  score: number;
  detail: string;
}

export interface HealthScore {
  overall: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F' | 'N/A';
  components: HealthScoreComponent[];
}

// ── Financial KPI diagnostics ─────────────────────────────────────────────────

export type FinancialHealthStatus = 'HEALTHY' | 'WATCHLIST' | 'CRITICAL';

export interface FinancialKpi {
  /** Display name of the metric */
  label: string;
  /** Computed value */
  value: number;
  /** Human-readable formatted value (e.g. "1.8x", "72%", "28 d") */
  formatted: string;
  /** Healthy / Watchlist / Critical */
  status: FinancialHealthStatus;
  /** Metric category */
  pillar: 'LIQUIDITY' | 'PROFITABILITY' | 'EFFICIENCY' | 'CASH_FLOW' | 'GROWTH';
  /** Lower threshold for WATCHLIST (below = CRITICAL) */
  thresholdCritical: number;
  /** Lower threshold for HEALTHY (below = WATCHLIST) */
  thresholdHealthy: number;
  /** Higher-is-better (true) or lower-is-better (false, e.g. DSO) */
  higherIsBetter: boolean;
}

export interface FinancialHealthScore {
  /** 0–100 composite score */
  overall: number;
  /** Letter grade derived from overall */
  grade: 'A' | 'B' | 'C' | 'D' | 'F' | 'N/A';
  /** Executive status badge */
  status: FinancialHealthStatus;
  /** Individual KPI breakdown */
  kpis: FinancialKpi[];
  /** Period the score reflects */
  period: string;
  /** Currency of monetary amounts (ETB by default) */
  currency: string;
  /** Top 3 risks extracted from watchlist/critical KPIs */
  topRisks: string[];
  /** Immediate executive actions */
  immediateActions: string[];
  /** Raw inputs used for calculation */
  inputs: {
    currentAssets: number;
    currentLiabilities: number;
    cash: number;
    receivables: number;
    totalRevenue: number;
    totalExpenses: number;
    grossProfit: number;
    operatingCashFlow: number;
    ebitda: number;
    unrestricted_cash: number;
    avgMonthlyBurn: number;
    yoyRevenueGrowthPct: number;
    ebitdaMarginPct: number;
  };
  generatedAt: string;
}


export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp?: string | Date;
  apiVersion?: string;
  dbConnection?: 'OK' | 'ERROR';
  lastCheck?: string | Date | null; // Frontend uses this
  cleanupStats?: {
    pendingExpiredCache: number;
    recentAttendance: number;
    auditLogsCount: number;
  };
  ovdsSummary?: ovdsSummary;
  healthScore?: HealthScore;
  services?: Record<string, 'OK' | 'DEGRADED' | 'ERROR'>;
  uptime?: number;
  error?: string;
  statusCode?: number; // HTTP status code of the last failed check
}

export interface NetworkEvent {
  url: string;
  method: string;
  status: number | null;
  duration: number;
  timestamp: string | Date;
  isError: boolean;
}
