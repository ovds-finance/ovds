/**
 * ovds UI components — centralized in @ovds/ui.
 * Import from '@ovds/ui' directly, not from this file.
 *
 * All components are exported under both their original camelCase name
 * (backward compat) and their canonical PascalCase name (React convention).
 */
export { ovdsKpiCard, ovdsKpiCard as OvdsKpiCard } from './OvdsKpiCard';
export { OvdsPageHeader, OvdsPageHeader as ovdsPageHeader } from './OvdsPageHeader';
export type { ovdsTab } from './OvdsPageHeader';
export { ovdsSummaryBar, ovdsSummaryBar as OvdsSummaryBar } from './OvdsSummaryBar';
export { OvdsStatsStrip, OvdsStatsStrip as ovdsStatsStrip } from './OvdsStatsStrip';
export type { StripStat } from './OvdsStatsStrip';
export { OvdsToolbar, OvdsToolbar as ovdsToolbar } from './OvdsToolbar';
export { OvdsEmptyState, OvdsEmptyState as ovdsEmptyState } from './OvdsEmptyState';
export { ovdsNavCard, ovdsNavCard as OvdsNavCard } from './OvdsNavCard';
export { ovdsHealthScore, ovdsHealthScore as OvdsHealthScore } from './OvdsHealthScore';
export { TaxDeadlineBanner } from './TaxDeadlineBanner';
export type { TaxDeadlineBannerProps } from './TaxDeadlineBanner';
export { MetricCard as ovdsMetricCard, MetricCard as OvdsMetricCard, MetricCard } from './MetricCard';
export type { MetricCardProps as ovdsMetricCardProps, MetricCardProps } from './MetricCard';
export { DataRow } from './DataRow';
export { DashboardLayout } from './DashboardLayout';
