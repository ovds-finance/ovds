/**
 * Financial reporting hooks — canonical re-export from services/reportsApi.
 *
 * Covers IAS 12 deferred tax, IAS 1 equity movements, IFRS 9 ECL,
 * IFRS 15 revenue recognition, AR/AP aging, approval workflows,
 * group consolidation, and GRN/3-way matching hooks.
 * Implementation lives in services/reportsApi.ts. This file satisfies the
 * AGENTS.md rule that hooks (`use*.ts`) live under src/hooks/.
 */
export {
  // IAS 12 — Deferred Tax
  useDeferredTax,
  // IAS 1 — Changes in Equity
  useEquityMovements,
  // IFRS 9 — ECL
  useIfrs9Ecl,
  // IFRS 15 — Revenue Recognition
  useIfrs15Schedule,
  useIfrs15ComplianceCheck,
  // AR/AP Aging
  useArAgingFull,
  useApAgingFull,
  // Approval Workflow
  useApprovalRules,
  usePendingApprovals,
  // Group Consolidation
  useConsolidation,
  // GRN / 3-way matching
  useGrns,
  useGrnStats,
} from '../services/reportsApi';
