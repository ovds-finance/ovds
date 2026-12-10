/**
 * @ovds/domains-compliance
 * AABE/IFRS compliance control tower — aggregates accounting, tax, and reporting
 * into a unified dashboard, statutory reports, audit-readiness score, and dual-ledger status.
 */
export { LedgerComplianceService } from './lib/compliance.service';
export type {
  IGlComplianceDeps,
  IGlAccountingDeps,
  IGlTaxDeps,
  IGlReportDeps,
} from './lib/compliance.service';
