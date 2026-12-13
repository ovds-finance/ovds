/**
 * Extended tax module hooks — canonical re-export from services/newTaxApi.
 *
 * Covers property tax, excise tax, stamp duty, gratuity, budget variance,
 * sub-ledger, cost centres, declaration readiness, and IRN hooks.
 * Implementation lives in services/newTaxApi.ts. This file satisfies the
 * AGENTS.md rule that hooks (`use*.ts`) live under src/hooks/.
 */
export {
  // Property Tax
  usePropertyTaxDashboard,
  usePropertyRecords,
  usePropertyAssessments,
  // Excise Tax
  useExciseDashboard,
  useExciseRecords,
  useExciseFilings,
  // Stamp Duty
  useStampDutyRecords,
  // Gratuity
  useGratuityRecords,
  // Budget Variance
  useBudgetVarianceSummary,
  useBudgetVarianceDetail,
  useBudgetVarianceTrend,
  // Sub-Ledger
  useArSummary,
  useArCustomers,
  useApVendors,
  useApSummary,
  // Cost Centres
  useCostCenters,
  useCostCenterAllocations,
  useCostCenterPerformance,
  // Penalty / Overdue
  useOverdueTaxSummary,
  // Opening Balance
  useOpeningBalanceStatus,
  // Declaration Readiness
  useDeclarationReadiness,
  useVatPeriodSummary,
  // IRN / Apportionment
  useInvoiceIrn,
  useFilingApportionment,
} from '../services/newTaxApi';
