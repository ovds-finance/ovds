// accounting library exports
export { TaxRateService } from "./tax-rate.service.js";
export type {
  CreateTaxRateDto,
  BulkToggleDto,
  BulkDeleteDto,
  TaxRatePrisma,
  TaxRateAuditLogger,
} from "./tax-rate.service.js";

// Ledger Observer — Ovds SaaS domain event → GL posting bridge
export { LedgerObserver } from "./ledger-observer.js";
export type {
  LedgerPersistence,
  JournalEntryInput,
  JournalLineInput,
} from "./ledger-observer.js";

// Accounting declaration lifecycle (build/validate/submit/amend/acknowledge)
export { AccountingDeclarationService } from "./declaration.service.js";
export type {
  AccountingDeclaration,
  DeclarationType,
  DeclarationStatus,
  PeriodCloseChecklistItem,
  VatReconciliation,
} from "./declaration.service.js";
