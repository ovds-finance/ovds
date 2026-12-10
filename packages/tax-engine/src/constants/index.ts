/**
 * @ovds/tax-engine/constants — Ethiopian Tax Constants
 *
 * Single source of truth for all Ethiopian tax rates, thresholds, and regulatory
 * parameters per Proclamation No. 1395/2025, 979/2016, 285/2002, 609/2008,
 * 1186/2020, 1239/2021, 110/1998, 570/2025, and related ERCA directives.
 *
 * All monetary values in ETB unless otherwise noted.
 */

// -- VAT -------------------------------------------------------------------
export const VAT_RATE = 0.15; // 15% standard VAT (Proc. 1341/2024)
export const VAT_REGISTRATION_THRESHOLD = 2_000_000; // ETB 2M/year (Regulation No. 570/2025)

// -- Withholding Tax (Proc. 1395/2025) -------------------------------------
export const WHT_IMPORT_RATE = 0.03; // 3% withholding on imports
export const WHT_SERVICE_RATE = 0.03; // 3% on domestic services >= ETB 500
export const WHT_GOODS_RATE = 0.03; // 3% on domestic goods >= ETB 10,000
export const WHT_GOVERNMENT_RATE = 0.30; // 30% on government contract payments
export const WHT_DIVIDEND_RATE = 0.15; // 15% dividend WHT (Proc. 1395/2025 Art. 52)
export const WHT_INTEREST_RATE = 0.10; // 10% standard interest WHT
export const WHT_INTEREST_FI_RATE = 0.30; // 30% interest — financial institutions/credit sales
export const WHT_ROYALTY_ARTISTIC = 0.05; // 5% royalties on artistic/cultural works
export const WHT_ROYALTY_TECHNICAL = 0.10; // 10% royalties on technical/industrial/copyright
export const WHT_MGMT_FEES_NR = 0.15; // 15% management fees — non-resident
export const WHT_TECH_FEES_NR = 0.15; // 15% technical fees — non-resident
export const WHT_SERVICE_NR_RATE = 0.15; // 15% non-resident services (general)
export const WHT_SERVICE_THRESHOLD = 500; // ETB 500 minimum for service WHT
export const WHT_GOODS_THRESHOLD = 10_000; // ETB 10,000 minimum for goods WHT

// -- Schedule D flat rates (Proc. 1395/2025) -------------------------------
export const CAPITAL_GAINS_RATE = 0.15; // 15% on disposal of shares, bonds, buildings
export const GAMES_OF_CHANCE_RATE = 0.20; // 20% on lottery/tombola winnings
export const REPATRIATED_PROFIT_RATE = 0.15; // 15% on branch profits repatriated abroad
export const UNDISTRIBUTED_PROFIT_RATE = 0.15; // 15% on undistributed profits
export const DIGITAL_CONTENT_RATE = 0.15; // 15% on digital content creator income

// -- Turnover Tax (TOT) — Category C taxpayers ----------------------------
export const TOT_GOODS_RATE = 0.02; // 2% on locally sold goods
export const TOT_CONSTRUCTION_RATE = 0.02; // 2% on construction contractors, grain mills, farm machinery
export const TOT_SERVICES_RATE = 0.10; // 10% on all other general services
export const TOT_THRESHOLD_ETB = 500_000; // Annual turnover below which TOT applies (VAT < 2M)

// -- Business Income Tax (BIT / CIT) ----------------------------------------
export const BIT_MAX_RATE = 0.30; // 30% flat on corporate taxable profit (Proc. 979/2016)
export const MAT_RATE = 0.025; // 2.5% Minimum Alternative Tax on turnover
export const CAT_A_THRESHOLD = 1_000_000; // ETB 1M annual turnover -> mandatory VAT + BIT (Proc. 1395/2025)

// -- Expense deductibility: electronic settlement cap ----------------------
export const CASH_PAYMENT_DEDUCTION_CAP = 50_000; // ETB 50,000
export const ELECTRONIC_SETTLEMENT_MODES = [
  'CHEQUE',
  'CPO',
  'Local Bank Transfer',
  'SWIFT',
  'Wire Transfer',
  'Letter of Credit',
  'Card',
] as const;

// -- Rental Income Tax (Schedule B) ----------------------------------------
export const CORPORATE_RENTAL_RATE = 0.30; // 30% flat for entities/bodies on rental income

// -- Import & Customs -------------------------------------------------------
export const IMPORT_SURTAX_RATE = 0.10; // 10% import surtax on CIF + Customs Duty + Excise
export const CUSTOMS_DUTY_MIN = 0.00; // Minimum customs tariff (exempt)
export const CUSTOMS_DUTY_MAX = 0.35; // Maximum customs tariff (35%)

// -- Excise Tax (Proc. 1186/2020 + Amend. 1239/2021) -----------------------
export const EXCISE_RATE_MIN = 0.05; // 5% minimum
export const EXCISE_RATE_MAX = 5.00; // 500% maximum (cigarettes)

export const EXCISE_RATES: Record<string, number> = {
  ALCOHOL: 0.15,
  TOBACCO: 0.20,
  AUTOMOBILE_GT_1800CC: 0.55,
  AUTOMOBILE_LT_1800CC: 0.47,
  AUTOMOBILE_ELECTRIC: 0.25,
  JEWELRY: 0.30,
  YACHT: 0.35,
  PRIVATE_AIRCRAFT: 0.50,
  FIREARMS: 0.40,
  SUGAR_SWEETENED: 0.10,
  ENERGY_DRINK: 0.175,
  PLASTIC: 0.05,
};

// -- Stamp Duty (Proc. 110/1998) -------------------------------------------
export const STAMP_DUTY_MIN = 500; // ETB 500 minimum on legal contracts

// -- DRRF (Disaster Risk Response Fund) ------------------------------------
export const DRRF_RATE = 0.01; // 1% levy

// -- Payroll / Pension ------------------------------------------------------
export const PENSION_EMPLOYEE = 0.07; // 7% employee contribution
export const PENSION_EMPLOYER = 0.11; // 11% employer contribution
export const PENSION_CAP_ETB = 15_000; // Monthly cap for pension contributions

// -- Penalty & Interest Rates -----------------------------------------------
export const LATE_FILING_MIN = 500; // ETB minimum late-filing penalty
export const LATE_FILING_RATE = 0.05; // 5% of tax due, per month
export const UNDER_DECLARATION_RATE = 0.10; // 10% of under-declared amount
export const FALSE_RETURN_RATE = 0.25; // 25% for false/fraudulent returns
export const OBSTRUCTION_PENALTY = 1000; // Flat obstruction fine
export const NON_COMPLIANCE_RATE = 0.02; // Recurring non-compliance
export const INTEREST_MONTHLY = 0.0175; // 21% p.a. / 12 late-payment interest

// -- Misc / regulatory -------------------------------------------------------
export const CURRENCY = 'ETB';
export const FISCAL_YEAR_START = 7; // Ethiopian fiscal year starts July (Hamle)

// -- Graduate Tax (Higher Education Cost Sharing — Reg. 154/2008) ----------
export const GRADUATE_TAX_MIN_RATE = 0.10; // ≥10% of monthly income
export const GRADUATE_TAX_BOARDING_PCT = 1.00; // 100% of boarding/lodging costs
export const GRADUATE_TAX_TUITION_MIN = 0.15; // Minimum 15% of tuition-related costs

// -- Import & Advance BIT (Schedule C — Proc. 979/2016) --------------------
export const ADVANCE_BIT_RATE = 0.03; // 3% of CIF value for Schedule C importers
export const COMESA_RATE_REDUCTION = 0.10; // 10% reduction from standard customs duty

// -- Transfer Pricing (Directive 2015) -------------------------------------
export const TP_DOCUMENTATION_THRESHOLD = 500_000; // ETB 500,000 annual TP documentation threshold

// -- Tax Dispute Deposits (Proc. 983/2016 s.27) ----------------------------
export const TAC_DEPOSIT_PCT = 0.50; // 50% of disputed tax required for TAC appeal
export const HIGH_COURT_DEPOSIT_PCT = 0.75; // 75% required for Federal High Court appeal

// -- Thin Capitalisation (Proc. 979/2016 s.20.3) ---------------------------
export const THIN_CAP_RATIO = 2.0; // Debt:equity ratio threshold (2:1)

// -- Foreign Tax Credit (Proc. 979/2016 s.20.1) ----------------------------
export const FOREIGN_CREDIT_YEARS = 2; // Must be paid within 2 years of year-end

// -- Tax Loss Carry Forward (Proc. 979/2016 s.25) --------------------------
export const LOSS_CARRY_FORWARD_YEARS = 5; // Maximum 5 tax years
export const LOSS_CONSECUTIVE_MAX = 2; // Disallowed after 2 consecutive loss years

// -- BIT Progressive Brackets (Individuals / Sole Proprietors) -------------
export const BIT_BRACKETS = [
  { min: 0, max: 7_200, rate: 0, deduction: 0 },
  { min: 7_201, max: 19_800, rate: 0.10, deduction: 720 },
  { min: 19_801, max: 38_400, rate: 0.15, deduction: 1_710 },
  { min: 38_401, max: 63_000, rate: 0.20, deduction: 3_630 },
  { min: 63_001, max: 93_600, rate: 0.25, deduction: 6_780 },
  { min: 93_601, max: 130_800, rate: 0.30, deduction: 11_460 },
  { min: 130_801, max: Infinity, rate: 0.35, deduction: 18_000 },
] as const;

// -- PIT Brackets (Proclamation No. 1395/2025 — effective July 7, 2025) --------
// Tax-free threshold raised from ETB 600 → ETB 2,000
// 6 brackets (reduced from 7); top rate 35% applies above ETB 14,000
export const PIT_BRACKETS_2025 = [
  { min: 0,       max: 2_000,  rate: 0,    deduction: 0 },
  { min: 2_001,   max: 4_000,  rate: 0.15, deduction: 300 },
  { min: 4_001,   max: 7_000,  rate: 0.20, deduction: 500 },
  { min: 7_001,   max: 10_000, rate: 0.25, deduction: 850 },
  { min: 10_001,  max: 14_000, rate: 0.30, deduction: 1_350 },
  { min: 14_001,  max: Infinity, rate: 0.35, deduction: 2_050 },
] as const;

export const PIT_BRACKETS_2016 = [
  { min: 0,       max: 600,    rate: 0,    deduction: 0 },
  { min: 601,     max: 1_650,  rate: 0.10, deduction: 60 },
  { min: 1_651,   max: 3_200,  rate: 0.15, deduction: 142.50 },
  { min: 3_201,   max: 5_250,  rate: 0.20, deduction: 302.50 },
  { min: 5_251,   max: 7_800,  rate: 0.25, deduction: 565 },
  { min: 7_801,   max: 10_900, rate: 0.30, deduction: 955 },
  { min: 10_901,  max: Infinity, rate: 0.35, deduction: 1_500 },
] as const;

export const PIT_BRACKETS = PIT_BRACKETS_2025;

export type PitBracketSet = typeof PIT_BRACKETS_2025 | typeof PIT_BRACKETS_2016;

export interface PITResult {
  grossSalary: number;
  pensionEmployee: number;
  taxableIncome: number;
  incomeTax: number;
  pensionEmployer: number;
  drrf: number;
  netSalary: number;
  effectiveRate: number;
}

/** CamelCase alias consumed by frontend / ui packages. */
export type PitResult = PITResult;

/**
 * Compute Ethiopian Pay-As-You-Earn (PAYE) for a single employee.
 * @param grossSalary           Monthly gross earnings (ETB)
 * @param pensionRate          Employee pension rate (default 7% — Proc. 1268/2023)
 * @param employerPensionRate  Employer pension rate (default 11%)
 * @param brackets             Optional bracket set (defaults to PIT_BRACKETS)
 */
export function calculatePIT(
  grossSalary: number,
  pensionRate: number = PENSION_EMPLOYEE,
  employerPensionRate: number = PENSION_EMPLOYER,
  brackets: PitBracketSet = PIT_BRACKETS,
): PITResult {
  const insurableEarnings = Math.min(grossSalary, PENSION_CAP_ETB);
  const pensionEmployee = Math.round(insurableEarnings * pensionRate * 100) / 100;
  const taxableIncome = Math.round(Math.max(0, grossSalary - pensionEmployee) * 100) / 100;

  let rawIncomeTax = 0;
  for (let i = brackets.length - 1; i >= 0; i--) {
    const b = brackets[i];
    if (taxableIncome >= b.min) {
      rawIncomeTax = Math.max(0, taxableIncome * b.rate - b.deduction);
      break;
    }
  }
  const incomeTax = Math.round(rawIncomeTax * 100) / 100;
  const pensionEmployer = Math.round(insurableEarnings * employerPensionRate * 100) / 100;
  const drrf = Math.round(grossSalary * DRRF_RATE * 100) / 100;
  const netSalary = Math.round((grossSalary - pensionEmployee - incomeTax - drrf) * 100) / 100;
  const effectiveRate = grossSalary > 0 ? incomeTax / grossSalary : 0;

  return {
    grossSalary: Math.round(grossSalary * 100) / 100,
    pensionEmployee,
    taxableIncome,
    incomeTax,
    pensionEmployer,
    drrf,
    netSalary,
    effectiveRate,
  };
}

// -- Consolidated ETH_TAX object (single source of truth) --------------------
// -- DRRF Categories --------------------------------------------------------
export const DRRF_CATEGORIES = {
  LOAN_VALUE: 0.01,
  INSURANCE_PREMIUM: 0.01,
  SERVICE_FEES: 0.05,
  AIRTIME_SALES: 0.05,
  TICKET_SALES: 0.05,
  ANNUAL_SALES_REVENUE: 0.05,
  FUEL_SALES: 0.05,
  TOBACCO_ALCOHOL: 0.05,
  GOVERNMENT_SERVICES: 0.05,
  SALARY_CONTRIBUTION: 0.01,
  TELECOM_DIGITAL: 0.05,
  DIVIDEND: 0.01,
  OTHER: 0.01,
} as const;

// -- Consolidated ETH_TAX object for backward compatibility ----------------
export const ETH_TAX = {
  VAT_RATE,
  VAT_REGISTRATION_THRESHOLD,
  WHT_IMPORT_RATE,
  WHT_SERVICE_RATE,
  WHT_GOODS_RATE,
  WHT_GOVERNMENT_RATE,
  WHT_DIVIDEND_RATE,
  WHT_INTEREST_RATE,
  WHT_INTEREST_FI_RATE,
  WHT_ROYALTY_ARTISTIC,
  WHT_ROYALTY_TECHNICAL,
  WHT_MGMT_FEES_NR,
  WHT_TECH_FEES_NR,
  WHT_SERVICE_NR_RATE,
  WHT_SERVICE_THRESHOLD,
  WHT_GOODS_THRESHOLD,
  CAPITAL_GAINS_RATE,
  GAMES_OF_CHANCE_RATE,
  REPATRIATED_PROFIT_RATE,
  UNDISTRIBUTED_PROFIT_RATE,
  DIGITAL_CONTENT_RATE,
  TOT_GOODS_RATE,
  TOT_CONSTRUCTION_RATE,
  TOT_SERVICES_RATE,
  TOT_THRESHOLD_ETB,
  BIT_MAX_RATE,
  MAT_RATE,
  CAT_A_THRESHOLD,
  CASH_PAYMENT_DEDUCTION_CAP,
  ELECTRONIC_SETTLEMENT_MODES,
  CORPORATE_RENTAL_RATE,
  IMPORT_SURTAX_RATE,
  CUSTOMS_DUTY_MIN,
  CUSTOMS_DUTY_MAX,
  EXCISE_RATE_MIN,
  EXCISE_RATE_MAX,
  EXCISE_RATES,
  STAMP_DUTY_MIN,
  DRRF_RATE,
  PENSION_EMPLOYEE,
  PENSION_EMPLOYER,
  PENSION_CAP_ETB,
  CURRENCY,
  FISCAL_YEAR_START,
  GRADUATE_TAX_MIN_RATE,
  GRADUATE_TAX_BOARDING_PCT,
  GRADUATE_TAX_TUITION_MIN,
  ADVANCE_BIT_RATE,
  COMESA_RATE_REDUCTION,
  TP_DOCUMENTATION_THRESHOLD,
  TAC_DEPOSIT_PCT,
  HIGH_COURT_DEPOSIT_PCT,
  THIN_CAP_RATIO,
  FOREIGN_CREDIT_YEARS,
  LOSS_CARRY_FORWARD_YEARS,
  LOSS_CONSECUTIVE_MAX,
  PIT_BRACKETS_2025,
  PIT_BRACKETS_2016,
  PIT_BRACKETS,
  LATE_FILING_MIN,
  LATE_FILING_RATE,
  UNDER_DECLARATION_RATE,
  FALSE_RETURN_RATE,
  OBSTRUCTION_PENALTY,
  NON_COMPLIANCE_RATE,
  INTEREST_MONTHLY,
  BIT_BRACKETS,
  DRRF_CATEGORIES,
} as const;

export type EthTax = typeof ETH_TAX;