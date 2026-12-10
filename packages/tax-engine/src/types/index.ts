/**
 * @ovds/tax-engine/types — Unified Type Definitions
 *
 * Single source of truth for all tax-engine types.
 * Re-exports from shared Schedule C types and defines internal types.
 */

import { Decimal } from 'decimal.js';

// -- Primitive types ---------------------------------------------------------
export type DecimalSource = Decimal | number | string;

// -- Result wrapper ----------------------------------------------------------
export interface TaxResult<T> {
  success: boolean;
  data?: T;
  errors?: string[];
  warnings?: string[];
}

// -- VAT ---------------------------------------------------------------------
export interface NetVatInput {
  outputVat: DecimalSource;
  inputVat: DecimalSource;
}

export interface NetVatResult {
  outputVat: Decimal;
  inputVat: Decimal;
  netVatPayable: Decimal;
}

export interface VatBreakdownItem {
  rateType: string;
  rate: Decimal;
  taxableAmount: Decimal;
  vatAmount: Decimal;
}

// -- WHT ---------------------------------------------------------------------
export type WhtType =
  | 'GOODS'
  | 'SERVICES'
  | 'RENT'
  | 'DIVIDEND'
  | 'INTEREST'
  | 'GOVERNMENT'
  | 'SERVICES_NR';

export interface WhtInput {
  grossAmount: DecimalSource;
  category: WhtType;
  isNonResident?: boolean;
}

export interface WhtResult {
  grossAmount: Decimal;
  whtRate: Decimal;
  whtAmount: Decimal;
  netPayable: Decimal;
}

// -- BIT ---------------------------------------------------------------------
export interface CorporateBitInput {
  taxableProfit: DecimalSource;
  annualRevenue?: DecimalSource;
}

export interface CorporateBitResult {
  regularTax: Decimal;
  matTax: Decimal;
  taxPayable: Decimal;
  matApplies: boolean;
  effectiveRate: Decimal;
}

export interface IndividualBitResult {
  tax: Decimal;
  effectiveRate: Decimal;
}

export interface BitBracket {
  min: number;
  max: number | 'Infinity';
  rate: number;
  deduction: number;
}

// -- TOT ---------------------------------------------------------------------
export type TotType = 'GOODS' | 'SERVICES' | 'CONSTRUCTION_GRAIN_FARM' | 'IMPORT';

export interface TotInput {
  goodsAmount: DecimalSource;
  servicesAmount: DecimalSource;
  constructionAmount?: DecimalSource;
}

export interface TotResult {
  totGoods: Decimal;
  totServices: Decimal;
  totConstruction: Decimal;
  totalTot: Decimal;
}

export interface SingleTotInput {
  amount: DecimalSource;
  type: TotType;
  isVatRegistered: boolean;
}

export interface SingleTotResult {
  totAmount: Decimal;
  rate: Decimal;
  applicable: boolean;
}

// -- DRRF --------------------------------------------------------------------
export type DrrfCategory =
  | 'LOAN_VALUE'
  | 'INSURANCE_PREMIUM'
  | 'SERVICE_FEES'
  | 'AIRTIME_SALES'
  | 'TICKET_SALES'
  | 'ANNUAL_SALES_REVENUE'
  | 'FUEL_SALES'
  | 'TOBACCO_ALCOHOL'
  | 'GOVERNMENT_SERVICES'
  | 'SALARY_CONTRIBUTION'
  | 'TELECOM_DIGITAL'
  | 'DIVIDEND'
  | 'OTHER';

export interface DrrfInput {
  amount: DecimalSource;
  category: DrrfCategory;
}

export interface DrrfResult {
  levyAmount: Decimal;
  rate: Decimal;
  netAmount: Decimal;
}

// -- Excise ------------------------------------------------------------------
export type ExciseCategory =
  | 'ALCOHOL'
  | 'TOBACCO'
  | 'AUTOMOBILE_GT_1800CC'
  | 'AUTOMOBILE_LT_1800CC'
  | 'AUTOMOBILE_ELECTRIC'
  | 'JEWELRY'
  | 'YACHT'
  | 'PRIVATE_AIRCRAFT'
  | 'FIREARMS'
  | 'SUGAR_SWEETENED'
  | 'ENERGY_DRINK'
  | 'PLASTIC';

export interface ExciseInput {
  amount: DecimalSource;
  category: ExciseCategory;
}

export interface ExciseResult {
  exciseAmount: Decimal;
  rate: Decimal;
  applicable: boolean;
}

// -- Stamp Duty --------------------------------------------------------------
export interface StampDutyInput {
  isContract: boolean;
  contractValue: DecimalSource;
}

export interface StampDutyResult {
  stampDutyAmount: Decimal;
  rate: Decimal;
  required: boolean;
}

// -- Import Surtax -----------------------------------------------------------
export interface ImportSurtaxInput {
  cifValue: DecimalSource;
  customsDuty?: DecimalSource;
  exciseDuty?: DecimalSource;
}

export interface ImportSurtaxResult {
  importSurtaxAmount: Decimal;
  rate: Decimal;
  importBase: Decimal;
}

// -- Penalties ---------------------------------------------------------------
export interface PenaltyInput {
  taxDue: DecimalSource;
  daysLate: number;
  underDeclaredAmount?: DecimalSource;
  isFalseReturn?: boolean;
  hasFiledReturn?: boolean;
  isObstruction?: boolean;
  isNonCompliant?: boolean;
}

export interface PenaltyBreakdown {
  type: string;
  description: string;
  amount: Decimal;
}

export interface PenaltyResult {
  lateFilingPenalty: Decimal;
  underDeclarationPenalty: Decimal;
  falseReturnPenalty: Decimal;
  obstructionPenalty: Decimal;
  nonCompliancePenalty: Decimal;
  totalPenalty: Decimal;
  breakdown: PenaltyBreakdown[];
}

// -- Interest ----------------------------------------------------------------
export interface InterestInput {
  taxDue: DecimalSource;
  daysLate: number;
}

export interface InterestResult {
  interestAmount: Decimal;
  monthlyRate: Decimal;
  months: number;
  annualRate: Decimal;
}

// -- Validation --------------------------------------------------------------
export interface ValidationContext {
  [key: string]: Decimal | number | string | boolean | undefined;
}

export interface ValidationResult {
  valid: boolean;
  message: string;
  rule?: string;
  severity?: 'error' | 'warning';
}

export interface ValidationRule {
  name: string;
  check: (context: ValidationContext) => ValidationResult | null;
  severity: 'error' | 'warning';
}

// -- Filing period -----------------------------------------------------------
export interface FilingPeriod {
  year: number;
  month: number; // 1-12
  periodType: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
}

// -- Taxpayer ----------------------------------------------------------------
export interface TaxpayerProfile {
  tin: string;
  name: string;
  isVatRegistered: boolean;
  isCategoryA: boolean;
  sector?: 'GENERAL_COMMERCIAL' | 'BANK' | 'INSURANCE';
}

// -- Filing Summary ----------------------------------------------------------
export interface FilingSummary {
  period: FilingPeriod;
  taxpayer: TaxpayerProfile;
  vat?: NetVatResult;
  wht?: WhtResult[];
  bit?: CorporateBitResult | IndividualBitResult;
  tot?: TotResult;
  drrf?: DrrfResult[];
  excise?: ExciseResult[];
  penalties?: PenaltyResult;
  interest?: InterestResult;
  totalPayable: Decimal;
}

// -- Export Decimal for consumers --------------------------------------------
export { Decimal } from 'decimal.js';