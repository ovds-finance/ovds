/**
 * schedule-c.types.ts — Schedule C Business Income Tax Declaration types.
 *
 * Unified data model serving all 6 form variants:
 *   - Sector Based / Consolidated × General & Commercial / Bank / Insurance
 *
 * Section 1 (Taxpayer Information), Section 3 (Certification), and Section 4
 * (Office Use Only) are identical across all variants. Only Section 2 (Tax
 * Declaration line items) differs: each sector has its own line-item list and
 * its own printed form line numbers. Sector Based and Consolidated forms within
 * the same sector share identical line numbers.
 *
 * All monetary values are stored as ETB decimal numbers at the type boundary;
 * the compute layer (schedule-c.ts) converts to santim integers for exact math.
 *
 * Legal basis: Federal Income Tax Proclamation No. 1395/2025, Ministry of Revenue.
 */
export type ScheduleCSector = 'GENERAL_COMMERCIAL' | 'BANK' | 'INSURANCE';
export type ScheduleCFormType = 'SECTOR_BASED' | 'CONSOLIDATED';
export type ScheduleCVariant = `${ScheduleCSector}_${ScheduleCFormType}`;
export declare const SCHEDULE_C_SECTORS: Array<{
    key: ScheduleCSector;
    label: string;
    shortLabel: string;
    masterLineCount: number;
    formLineStart: number;
    formLineEnd: number;
}>;
export declare const SCHEDULE_C_FORM_TYPES: Array<{
    key: ScheduleCFormType;
    label: string;
}>;
export interface ScheduleCLineDef {
    masterLine: number;
    description: string;
    formLine: number;
    sectors?: ScheduleCSector[];
    computed?: boolean;
    group?: 'INCOME' | 'EXPENSE' | 'TAX' | 'CREDIT' | 'REFUND' | 'TOTAL';
}
export declare const SCHEDULE_C_LINE_DEFS: ScheduleCLineDef[];
export declare function getScheduleCLinesForSector(sector: ScheduleCSector): ScheduleCLineDef[];
/** Get the printed form line number for a master line on a given sector. */
export declare function getScheduleCFormLine(sector: ScheduleCSector, masterLine: number): number | undefined;
export interface ScheduleCTaxpayerInfo {
    /** Field 1 — Company Name or Name, Father's Name, Grandfather's Name */
    taxpayerName: string;
    /** Field 2a — Region */
    region: string;
    /** Field 2b — Zone / K-Ketema */
    zone: string;
    /** Field 2c — Woreda */
    woreda: string;
    /** Field 2d — Kebele / Farmers Association */
    kebele: string;
    /** Field 2e — House Number */
    houseNumber: string;
    /** Field 3 — TIN */
    tin: string;
    /** Field 4 — Tax Account Number */
    taxAccountNumber: string;
    /** Field 5 — Tax Center */
    taxCenter: string;
    /** Field 6 — Telephone Number */
    telephone: string;
    /** Field 7a — E-Mail Address */
    email: string;
    /** Field 7b — Fax Number */
    fax: string;
    /** Field 8 — Year */
    year: string;
    /** Document Number (Official Use Only) */
    documentNumber?: string;
    /** Page X of Y */
    pageOf?: string;
}
export interface ScheduleCLineValue {
    masterLine: number;
    valueCents: number;
    formLine: number;
    description: string;
    computed: boolean;
    sector: ScheduleCSector;
}
export interface ScheduleCDeclaration {
    id?: string;
    companyId: string;
    sector: ScheduleCSector;
    formType: ScheduleCFormType;
    year: number;
    taxpayerInfo: ScheduleCTaxpayerInfo;
    /** Master-line keyed values. Only non-computed lines are user-entered. */
    lines: Record<number, ScheduleCLineValue>;
    status: 'DRAFT' | 'FILED' | 'PAID' | 'EXEMPT';
    ercaReference?: string;
    filedAt?: string;
    createdAt?: string;
    updatedAt?: string;
}
export interface ScheduleCComputation {
    sector: ScheduleCSector;
    formType: ScheduleCFormType;
    year: number;
    /** All line results including computed totals, keyed by master line. */
    lines: Record<number, {
        valueCents: number;
        formLine: number;
        description: string;
        computed: boolean;
    }>;
    /** Key derived totals (santim). */
    totalIncomeCents: number;
    totalExpensesCents: number;
    netProfitLossCents: number;
    taxableIncomeCents: number;
    bitAtStandardRateCents: number;
    matAmountCents: number;
    businessProfitTaxPayableCents: number;
    totalTaxInclForeignCents: number;
    totalCreditsCents: number;
    netTaxDueCents: number;
    netTaxDueCentsRounded: number;
    totalRefundCents: number;
    /** Validation errors (empty = valid). */
    errors: string[];
}
export declare function emptyScheduleCLineValue(sector: ScheduleCSector, masterLine: number): ScheduleCLineValue;
export declare function initScheduleCLines(sector: ScheduleCSector): Record<number, ScheduleCLineValue>;
export declare function etbToCents(etb: number | string): number;
export declare function centsToEtb(cents: number): number;
