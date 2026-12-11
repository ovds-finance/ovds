/**
 * @ovds/core/browser — browser-safe barrel
 *
 * Exports everything from @ovds/core EXCEPT the CQRS sub-module, which
 * imports @nestjs/common and @nestjs/core (Node.js-only packages). Those
 * exports are only needed by the NestJS backend, not the React frontend.
 *
 * The Vite alias for @ovds/core points here instead of index.ts.
 */

export * from './kernel/module.interface';
export * from './kernel/module.registry';
export * from './kernel/module-discovery';
export * from './kernel/data-mapping-registry';
export * from './kernel/test-utils';
export * from './kernel/event-helpers';
export * from './kernel/module-bootstrap';
export * from './kernel/module-auto-discovery';
export * from './kernel/app-modules';
export * from './kernel/pipeline-interceptor';
export * from './events/event.interface';
export * from './events/event.bus';
export * from './events/event.dispatcher';
export * from './providers/module.provider';
export * from './providers/core.provider';
export * from './providers/service.provider';
export * from './settings/settings.interface';
export * from './settings/settings.service';
export * from './settings/module.config';
export * from './menu/menu.interface';
export * from './menu/menu.builder';
export * from './constants';
export { ModuleApp } from './module-app';
export type {
  ModuleAppOptions, ModuleAppInterface, ModuleAppInfo, ModuleAppContainer,
  ModuleAppEventBus, ModuleAppLogger, ModuleAppRoute, ModuleAppMenuItem,
  ModuleAppSetting, ModuleAppPermission, ModuleAppHealth, ModuleInstallType,
} from './module-app';

// ── VAT Declaration engine ────────────────────────────────────────────────────
export type {
  VatRateType, VatRate, VatContext, VatLineResult, VatResult,
  FilingFrequency, VatFilingPeriod, ComplianceSeverity,
  VatComplianceIssue, VatComplianceResult, VatReturnLine, VatReturnDraft,
  ReportFormat, VatReportTemplate, VatJurisdictionInfo,
  IVatRuleEngine,
  AuthorityAuthMethod, FilingChannel, VatAuthoritySpec,
  VatFilingFormSpec, VatLocale, VatModuleOptions,
  VatModuleEntry, TenantActivation, VatModuleSummary,
  VatRenderContext, VatRenderResult, IVatReportRenderer,
} from './vat/index';
export { AbstractVatRuleEngine }     from './vat/vat-rule-engine';
export { VatModule }                 from './vat/vat-module';
export { VatModuleRegistry, getVatModuleRegistry, resetVatModuleRegistry } from './vat/vat-module-registry';
export { VatReportEngine, getVatReportEngine, resetVatReportEngine }        from './vat/report/vat-report-engine';

// ── CQRS: export only the framework-agnostic interfaces & constant strings.
// Omit cqrs.module, cqrs.explorer, decorators.ts — all import @nestjs/*.
// The NestJS backend imports these from @ovds/core (the full index.ts).
export * from './cqrs/command.interface';
export * from './cqrs/query.interface';
export const COMMAND_HANDLER_METADATA = 'command_handler';
export const QUERY_HANDLER_METADATA = 'query_handler';
