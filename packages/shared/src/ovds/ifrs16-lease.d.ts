/**
 * IFRS 16 — Leases: initial recognition, amortisation schedule and
 * modification assessment (simplified actuarial engine).
 */
/** Fallback incremental borrowing rate when none is supplied (fraction/yr). */
export declare const IFRS16_DEFAULT_DISCOUNT_RATE = 0.1;
/** Monthly payment at or below which a lease is low-value (IFRS 16.5(b)). */
export declare const IFRS16_LOW_VALUE_MONTHLY_PAYMENT_ETB = 5000;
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
/**
 * IFRS 16 initial recognition — computes the lease liability
 * (PV of remaining payments) and the right-of-use asset.
 */
export declare function calculateLeaseInitialRecognition(input: Ifrs16LeaseInput): Ifrs16InitialRecognition;
/**
 * Build the full IFRS 16 amortisation schedule:
 * liability reduction (payment → interest + principal) plus
 * straight-line ROU depreciation over the lease term.
 */
export declare function generateLeaseAmortisationSchedule(input: Ifrs16LeaseInput, calc: Ifrs16InitialRecognition): Ifrs16AmortisationSchedule;
/**
 * Assess the impact of a lease modification (IFRS 16.44-46):
 * remeasure the liability and adjust the ROU asset by the delta.
 */
export declare function assessLeaseModification(original: Ifrs16LeaseInput, modified: Ifrs16LeaseInput): Ifrs16ModificationImpact;
