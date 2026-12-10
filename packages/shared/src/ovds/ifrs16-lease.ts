/**
 * IFRS 16 — Leases: initial recognition, amortisation schedule and
 * modification assessment (simplified actuarial engine).
 */

/** Fallback incremental borrowing rate when none is supplied (fraction/yr). */
export const IFRS16_DEFAULT_DISCOUNT_RATE = 0.1;

/** Monthly payment at or below which a lease is low-value (IFRS 16.5(b)). */
export const IFRS16_LOW_VALUE_MONTHLY_PAYMENT_ETB = 5_000;

export type Ifrs16LeaseType = 'FINANCE' | 'OPERATING';
export type Ifrs16AssetCategory = 'PROPERTY' | 'VEHICLE' | 'EQUIPMENT' | 'OTHER';
export type Ifrs16Exemption = 'NONE' | 'SHORT_TERM' | 'LOW_VALUE';

export interface Ifrs16LeaseInput {
  leaseNumber: string;
  leaseType: Ifrs16LeaseType;
  assetDescription: string;
  assetCategory: Ifrs16AssetCategory;
  lessorName: string;
  commencementDate: Date;
  endDate: Date;
  termMonths: number;
  monthlyPayment: number;
  discountRate?: number;
  initialDirectCosts?: number;
  prepaidRent?: number;
  leaseIncentives?: number;
  residualValueGuarantee?: number;
  purchaseOptionPrice?: number;
  purchaseOptionCertain?: boolean;
  renewalOptions?: string;
  currency?: string;
}

export interface Ifrs16InitialRecognition {
  leaseLiability: number;
  rouAsset: number;
  discountRate: number;
  exemptionApplied: Ifrs16Exemption;
  paymentsCount: number;
  totalPayments: number;
  presentValue: number;
}

export interface Ifrs16ScheduleEntry {
  period: number;
  payment: number;
  interest: number;
  principal: number;
  liabilityBalance: number;
  depreciation: number;
  rouBalance: number;
}

export interface Ifrs16AmortisationSchedule {
  entries: Ifrs16ScheduleEntry[];
  totalInterestExpense: number;
  totalDepreciation: number;
  totalPayments: number;
}

export interface Ifrs16ModificationImpact {
  isModification: boolean;
  remeasurementRequired: boolean;
  liabilityDelta: number;
  rouDelta: number;
  reason: string;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Present value of an ordinary annuity of monthly payments. */
function presentValueAnnuity(
  monthlyPayment: number,
  termMonths: number,
  annualRate: number,
): number {
  if (termMonths <= 0) return 0;
  const r = annualRate / 12;
  if (r === 0) return monthlyPayment * termMonths;
  return monthlyPayment * (1 - Math.pow(1 + r, -termMonths)) / r;
}

/**
 * IFRS 16 initial recognition — computes the lease liability
 * (PV of remaining payments) and the right-of-use asset.
 */
export function calculateLeaseInitialRecognition(
  input: Ifrs16LeaseInput,
): Ifrs16InitialRecognition {
  const term = Math.max(0, Math.round(Number(input.termMonths) || 0));
  const pmt = Math.max(0, Number(input.monthlyPayment) || 0);
  const rate =
    typeof input.discountRate === 'number' && input.discountRate > 0
      ? input.discountRate
      : IFRS16_DEFAULT_DISCOUNT_RATE;

  const totalPayments = pmt * term;

  // Recognition exemptions (IFRS 16.5-6): short-term (≤ 12 months, no
  // purchase option) and low-value underlying assets.
  let exemption: Ifrs16Exemption = 'NONE';
  if (term <= 12 && !input.purchaseOptionCertain && !input.renewalOptions) {
    exemption = 'SHORT_TERM';
  } else if (
    pmt > 0 &&
    pmt <= IFRS16_LOW_VALUE_MONTHLY_PAYMENT_ETB &&
    input.assetCategory === 'OTHER' &&
    !input.purchaseOptionCertain
  ) {
    exemption = 'LOW_VALUE';
  }

  // Exempt leases are expensed straight-line — no balance-sheet recognition.
  if (exemption !== 'NONE') {
    return {
      leaseLiability: 0,
      rouAsset: 0,
      discountRate: rate,
      exemptionApplied: exemption,
      paymentsCount: term,
      totalPayments: round2(totalPayments),
      presentValue: 0,
    };
  }

  const pv = presentValueAnnuity(pmt, term, rate);

  const rouAsset =
    pv +
    Math.max(0, Number(input.initialDirectCosts) || 0) +
    Math.max(0, Number(input.prepaidRent) || 0) -
    Math.max(0, Number(input.leaseIncentives) || 0) +
    (input.leaseType === 'FINANCE' ? Math.max(0, Number(input.residualValueGuarantee) || 0) : 0) +
    (input.purchaseOptionCertain ? Math.max(0, Number(input.purchaseOptionPrice) || 0) : 0);

  return {
    leaseLiability: round2(pv),
    rouAsset: round2(rouAsset),
    discountRate: rate,
    exemptionApplied: exemption,
    paymentsCount: term,
    totalPayments: round2(totalPayments),
    presentValue: round2(pv),
  };
}

/**
 * Build the full IFRS 16 amortisation schedule:
 * liability reduction (payment → interest + principal) plus
 * straight-line ROU depreciation over the lease term.
 */
export function generateLeaseAmortisationSchedule(
  input: Ifrs16LeaseInput,
  calc: Ifrs16InitialRecognition,
): Ifrs16AmortisationSchedule {
  const entries: Ifrs16ScheduleEntry[] = [];
  const n = Math.max(0, Math.round(Number(input.termMonths) || 0));
  const pmt = Math.max(0, Number(input.monthlyPayment) || 0);
  const r = (calc.discountRate || IFRS16_DEFAULT_DISCOUNT_RATE) / 12;
  const monthlyDepreciation = n > 0 ? calc.rouAsset / n : 0;

  let liability = calc.leaseLiability;
  let rou = calc.rouAsset;
  let totalInterest = 0;
  let totalPayments = 0;

  for (let period = 1; period <= n; period++) {
    const interest = round2(liability * r);
    const principal = round2(Math.min(pmt - interest, liability));
    liability = round2(Math.max(0, liability - principal));
    rou = round2(Math.max(0, rou - monthlyDepreciation));
    totalInterest = round2(totalInterest + interest);
    totalPayments = round2(totalPayments + pmt);
    entries.push({
      period,
      payment: round2(pmt),
      interest,
      principal,
      liabilityBalance: liability,
      depreciation: round2(monthlyDepreciation),
      rouBalance: rou,
    });
  }

  return {
    entries,
    totalInterestExpense: totalInterest,
    totalDepreciation: round2(monthlyDepreciation * n),
    totalPayments,
  };
}

/**
 * Assess the impact of a lease modification (IFRS 16.44-46):
 * remeasure the liability and adjust the ROU asset by the delta.
 */
export function assessLeaseModification(
  original: Ifrs16LeaseInput,
  modified: Ifrs16LeaseInput,
): Ifrs16ModificationImpact {
  const originalCalc = calculateLeaseInitialRecognition(original);
  const modifiedCalc = calculateLeaseInitialRecognition(modified);

  const isModification =
    original.termMonths !== modified.termMonths ||
    original.monthlyPayment !== modified.monthlyPayment ||
    original.endDate?.getTime?.() !== modified.endDate?.getTime?.() ||
    original.leaseType !== modified.leaseType;

  const liabilityDelta = round2(modifiedCalc.leaseLiability - originalCalc.leaseLiability);
  const rouDelta = round2(modifiedCalc.rouAsset - originalCalc.rouAsset);

  return {
    isModification,
    remeasurementRequired: isModification && liabilityDelta !== 0,
    liabilityDelta,
    rouDelta,
    reason: isModification
      ? liabilityDelta !== 0
        ? 'Lease terms changed — remeasure the lease liability and adjust the ROU asset by the delta (IFRS 16.45-46).'
        : 'Lease terms changed but the remeasured liability is unchanged.'
      : 'No substantive change in lease terms.',
  };
}
