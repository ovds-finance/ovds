/**
 * Tax hooks — canonical re-export from services/taxApi.
 *
 * Implementation lives in services/taxApi.ts alongside constants, types,
 * and pure API functions. This file satisfies the AGENTS.md rule that
 * hooks (`use*.ts`) live under src/hooks/.
 */
export {
  useTaxDashboard,
  useVatReconciliation,
  useIncomeTax,
  useTaxReports,
  useTaxpayerStatus,
  useWhtSummary,
  useNBECompliance,
  usePaymentIntegrationStats,
  useTaxAutomationStatus,
  useTotFilings,
  useTaxComplianceStatus,
  useDrrfLevies,
  useWhtReport,
  useOverdueSummary,
  useUniversalTaxRules,
  useUniversalTaxRulesBySector,
  useCompanyTaxProfile,
  useComplianceHealth,
  useFilingDeadlines,
} from '../services/taxApi';
