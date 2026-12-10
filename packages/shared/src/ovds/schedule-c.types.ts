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

import { toCents, fromCents } from './money';

// ════════════════════════════════════════════════════════════════════════════════
// Enums
// ════════════════════════════════════════════════════════════════════════════════

export type ScheduleCSector = 'GENERAL_COMMERCIAL' | 'BANK' | 'INSURANCE';
export type ScheduleCFormType = 'SECTOR_BASED' | 'CONSOLIDATED';

export type ScheduleCVariant = `${ScheduleCSector}_${ScheduleCFormType}`;

export const SCHEDULE_C_SECTORS: Array<{
  key: ScheduleCSector;
  label: string;
  shortLabel: string;
  masterLineCount: number;
  formLineStart: number;
  formLineEnd: number;
}> = [
  {
    key: 'GENERAL_COMMERCIAL',
    label: 'General / Commercial',
    shortLabel: 'General',
    masterLineCount: 59,
    formLineStart: 5,
    formLineEnd: 281,
  },
  {
    key: 'BANK',
    label: 'Bank',
    shortLabel: 'Bank',
    masterLineCount: 59,
    formLineStart: 5,
    formLineEnd: 276,
  },
  {
    key: 'INSURANCE',
    label: 'Insurance',
    shortLabel: 'Insurance',
    masterLineCount: 55,
    formLineStart: 5,
    formLineEnd: 261,
  },
];

export const SCHEDULE_C_FORM_TYPES: Array<{
  key: ScheduleCFormType;
  label: string;
}> = [
  { key: 'SECTOR_BASED', label: 'Sector Based' },
  { key: 'CONSOLIDATED', label: 'Consolidated' },
];

// ════════════════════════════════════════════════════════════════════════════════
// Line Item Master Definitions
//
// Each entry describes one logical line of the Schedule C declaration.
// `masterLine` is the logical index (1-based) within its sector's numbering.
// `formLine` is the printed line number on the physical form, which varies by
// sector. `sector` restricts which sectors the line applies to.
// ════════════════════════════════════════════════════════════════════════════════

export interface ScheduleCLineDef {
  masterLine: number;
  description: string;
  formLine: number;
  sectors?: ScheduleCSector[];
  computed?: boolean;
  group?: 'INCOME' | 'EXPENSE' | 'TAX' | 'CREDIT' | 'REFUND' | 'TOTAL';
}

export const SCHEDULE_C_LINE_DEFS: ScheduleCLineDef[] = [
  // ═══════════════════════════════════════════════════════════════════════════════
  // GENERAL / COMMERCIAL — master lines 1–59 (form lines 5–281)
  // ═══════════════════════════════════════════════════════════════════════════════
  // Income (1–12)
  { masterLine: 1,  description: 'Total income from sale of goods/services, no commission payable',                    formLine: 5,  group: 'INCOME' },
  { masterLine: 2,  description: 'Total income used to calculate commission (govt-regulated prices)',                 formLine: 10, group: 'INCOME' },
  { masterLine: 3,  description: 'Total commission income earned per law or contract',                                formLine: 15, group: 'INCOME' },
  { masterLine: 4,  description: 'Total commission income from fixed/regulated prices',                               formLine: 20, group: 'INCOME' },
  { masterLine: 5,  description: 'Business income from tax-exempt activity',                                          formLine: 25, group: 'INCOME' },
  { masterLine: 6,  description: 'Income exempt under bilateral/trilateral agreements',                               formLine: 30, group: 'INCOME' },
  { masterLine: 7,  description: 'Income not subject to Minimum Alternative Tax',                                     formLine: 35, group: 'INCOME' },
  { masterLine: 8,  description: 'Other taxable income',                                                              formLine: 40, group: 'INCOME' },
  { masterLine: 9,  description: 'Non Taxable Schedule "D" and other Income',                                         formLine: 45, group: 'INCOME' },
  { masterLine: 10, description: 'Total income from goods/services (sum Lines 5–45)',                                 formLine: 50, group: 'INCOME', computed: true },
  { masterLine: 11, description: 'Total income basis for business profit tax',                                        formLine: 55, group: 'INCOME', computed: true },
  { masterLine: 12, description: 'Total income basis for Alternative Minimum Tax',                                    formLine: 60, group: 'INCOME', computed: true },
  // Expenses (13–30)
  { masterLine: 13, description: 'Value of goods/services sold',                                                      formLine: 65, group: 'EXPENSE' },
  { masterLine: 14, description: 'Gross profit/loss',                                                                 formLine: 70, group: 'EXPENSE', computed: true },
  { masterLine: 15, description: 'Selling and distribution expenses',                                                 formLine: 75, group: 'EXPENSE' },
  { masterLine: 16, description: 'Employee salaries and wages',                                                       formLine: 80, group: 'EXPENSE' },
  { masterLine: 17, description: 'Other employee expenses',                                                           formLine: 85, group: 'EXPENSE' },
  { masterLine: 18, description: 'Repair and maintenance expenses',                                                   formLine: 90, group: 'EXPENSE' },
  { masterLine: 19, description: 'Investment/Participation Expenses',                                                 formLine: 95, group: 'EXPENSE' },
  { masterLine: 20, description: 'Technical service fees paid abroad',                                                formLine: 100, group: 'EXPENSE' },
  { masterLine: 21, description: 'Utilities Expenses',                                                                formLine: 105, group: 'EXPENSE' },
  { masterLine: 22, description: 'Transportation and related expenses',                                               formLine: 110, group: 'EXPENSE' },
  { masterLine: 23, description: 'Rental expenses',                                                                   formLine: 115, group: 'EXPENSE' },
  { masterLine: 24, description: 'Interest Expenses',                                                                 formLine: 120, group: 'EXPENSE' },
  { masterLine: 25, description: 'Depreciation expenses for fixed assets',                                            formLine: 125, group: 'EXPENSE' },
  { masterLine: 26, description: 'Amortisation expenses for intangible assets',                                       formLine: 130, group: 'EXPENSE' },
  { masterLine: 27, description: 'Deductible business licence fees and other charges',                                formLine: 135, group: 'EXPENSE' },
  { masterLine: 28, description: 'Deductible Donations',                                                              formLine: 140, group: 'EXPENSE' },
  { masterLine: 29, description: 'Other administrative expenses',                                                     formLine: 145, group: 'EXPENSE' },
  { masterLine: 30, description: 'Total expenses',                                                                    formLine: 150, group: 'EXPENSE', computed: true },
  // Profit / Loss (31–35)
  { masterLine: 31, description: 'Expenses for tax-relief sector out of total expenses',                              formLine: 155, group: 'TOTAL' },
  { masterLine: 32, description: 'Net profit/loss overall business',                                                  formLine: 160, group: 'TOTAL', computed: true },
  { masterLine: 33, description: 'Loss carried forward from previous periods',                                        formLine: 165, group: 'TOTAL' },
  { masterLine: 34, description: 'Loss permitted to be carried back',                                                 formLine: 170, group: 'TOTAL' },
  { masterLine: 35, description: 'Taxable business income / Total Loss',                                              formLine: 175, group: 'TOTAL', computed: true },
  // Tax (36–50)
  { masterLine: 36, description: 'Business profit tax payable at standard rate',                                      formLine: 180, group: 'TAX', computed: true },
  { masterLine: 37, description: 'Income tax under Minimum Alternative Tax rate',                                     formLine: 185, group: 'TAX', computed: true },
  { masterLine: 38, description: 'Business profit income tax payable',                                                formLine: 190, group: 'TAX', computed: true },
  { masterLine: 39, description: 'Net business profit tax on foreign-source income',                                  formLine: 195, group: 'TAX' },
  { masterLine: 40, description: 'Total business profit tax incl. foreign-source',                                    formLine: 200, group: 'TAX', computed: true },
  { masterLine: 41, description: 'Excess MAT paid previous year',                                                     formLine: 205, group: 'TAX' },
  { masterLine: 42, description: 'MAT carryforward proportionate share',                                              formLine: 210, group: 'TAX' },
  { masterLine: 43, description: 'Prior-year MAT allocated to this activity',                                         formLine: 215, group: 'TAX' },
  { masterLine: 44, description: 'Amount deductible when standard > MAT',                                             formLine: 220, group: 'TAX' },
  { masterLine: 45, description: 'Excess MAT paid this year',                                                         formLine: 225, group: 'TAX' },
  { masterLine: 46, description: 'Alternative Minimum Tax available',                                                 formLine: 230, group: 'TAX' },
  { masterLine: 47, description: 'MAT credit utilised this year',                                                     formLine: 235, group: 'TAX' },
  { masterLine: 48, description: 'Tax Payable',                                                                       formLine: 240, group: 'TAX', computed: true },
  { masterLine: 49, description: 'MAT carried to next year',                                                          formLine: 245, group: 'TAX' },
  { masterLine: 50, description: 'Quarterly Advance Payment',                                                         formLine: 250, group: 'CREDIT' },
  // Credits / Refund (51–59)
  { masterLine: 51, description: 'Withholding Tax domestic',                                                          formLine: 255, group: 'CREDIT' },
  { masterLine: 52, description: 'Withholding Tax import',                                                            formLine: 260, group: 'CREDIT' },
  { masterLine: 53, description: 'Total Credits',                                                                     formLine: 265, group: 'CREDIT', computed: true },
  { masterLine: 54, description: 'Net Tax Due/Refundable',                                                            formLine: 270, group: 'CREDIT', computed: true },
  { masterLine: 55, description: 'Net Tax Due',                                                                       formLine: 271, group: 'CREDIT' },
  { masterLine: 56, description: 'Refundable advance payment',                                                        formLine: 275, group: 'REFUND' },
  { masterLine: 57, description: 'Advance payment verified/refunded',                                                 formLine: 276, group: 'REFUND' },
  { masterLine: 58, description: 'Total refund',                                                                      formLine: 280, group: 'REFUND', computed: true },
  { masterLine: 59, description: 'Amount verified/refunded (excl. advance)',                                          formLine: 281, group: 'REFUND', computed: true },

  // ════════════════════════════════════════════════════════════════════════════════
  // BANK — master lines 1–59 (form lines 5–276)
  // Lines 1–14 income, 15–29 expense detail, 30–59 tax/credit/refund
  // ════════════════════════════════════════════════════════════════════════════════
  { masterLine: 1,  description: 'Total income from banking operations (excl. lines 10–45)',                          formLine: 5,  group: 'INCOME', sectors: ['BANK'] },
  { masterLine: 2,  description: 'Net Interest Income',                                                               formLine: 10, group: 'INCOME', sectors: ['BANK'] },
  { masterLine: 3,  description: 'Fees and Commission Income',                                                        formLine: 15, group: 'INCOME', sectors: ['BANK'] },
  { masterLine: 4,  description: 'Net Trading Income from Financial Instruments',                                     formLine: 20, group: 'INCOME', sectors: ['BANK'] },
  { masterLine: 5,  description: 'Gross Investment Income',                                                           formLine: 25, group: 'INCOME', sectors: ['BANK'] },
  { masterLine: 6,  description: 'Other Operating Income',                                                            formLine: 30, group: 'INCOME', sectors: ['BANK'] },
  { masterLine: 7,  description: 'Exempted from minimum alternative tax',                                             formLine: 35, group: 'INCOME', sectors: ['BANK'] },
  { masterLine: 8,  description: 'Taxable Income from Non Operating and other Income',                                formLine: 40, group: 'INCOME', sectors: ['BANK'] },
  { masterLine: 9,  description: 'Non Taxable Income from Schedule "D"',                                              formLine: 45, group: 'INCOME', sectors: ['BANK'] },
  { masterLine: 10, description: 'Total income from services (sum Lines 5–45)',                                       formLine: 50, group: 'INCOME', computed: true, sectors: ['BANK'] },
  { masterLine: 11, description: 'Total income basis for business profit tax',                                        formLine: 55, group: 'INCOME', computed: true, sectors: ['BANK'] },
  { masterLine: 12, description: 'Total income basis for Alternative Minimum Tax',                                    formLine: 60, group: 'INCOME', computed: true, sectors: ['BANK'] },
  { masterLine: 13, description: 'Cost of Service',                                                                   formLine: 65, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 14, description: 'Gross Profit/Loss',                                                                 formLine: 70, group: 'EXPENSE', computed: true, sectors: ['BANK'] },
  { masterLine: 15, description: 'Selling & Distribution',                                                            formLine: 75, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 16, description: 'Salaries',                                                                          formLine: 80, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 17, description: 'Other Employee Expenses',                                                           formLine: 85, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 18, description: 'Repair & Maintenance',                                                              formLine: 90, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 19, description: 'Investment Expenses',                                                               formLine: 95, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 20, description: 'Foreign Technical Fees',                                                            formLine: 100, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 21, description: 'Utilities',                                                                         formLine: 105, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 22, description: 'Travel',                                                                            formLine: 110, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 23, description: 'Rent',                                                                              formLine: 115, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 24, description: 'Interest',                                                                          formLine: 120, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 25, description: 'Depreciation',                                                                      formLine: 125, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 26, description: 'Amortization',                                                                      formLine: 130, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 27, description: 'Deductible Taxes',                                                                  formLine: 135, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 28, description: 'Donations',                                                                         formLine: 140, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 29, description: 'Other Expenses',                                                                    formLine: 145, group: 'EXPENSE', sectors: ['BANK'] },
  { masterLine: 30, description: 'Total Expenses',                                                                    formLine: 150, group: 'EXPENSE', computed: true, sectors: ['BANK'] },
  { masterLine: 31, description: 'Net profit/loss',                                                                   formLine: 155, group: 'TOTAL', computed: true, sectors: ['BANK'] },
  { masterLine: 32, description: 'Loss carried forward',                                                              formLine: 160, group: 'TOTAL', sectors: ['BANK'] },
  { masterLine: 33, description: 'Loss carried back',                                                                 formLine: 165, group: 'TOTAL', sectors: ['BANK'] },
  { masterLine: 34, description: 'Taxable income / Total Loss',                                                       formLine: 170, group: 'TOTAL', computed: true, sectors: ['BANK'] },
  { masterLine: 35, description: 'Taxable business income',                                                           formLine: 175, group: 'TOTAL', sectors: ['BANK'] },
  { masterLine: 36, description: 'Business profit tax standard rate',                                                 formLine: 175, group: 'TAX', computed: true, sectors: ['BANK'] },
  { masterLine: 37, description: 'MAT income tax',                                                                    formLine: 180, group: 'TAX', sectors: ['BANK'] },
  { masterLine: 38, description: 'Business profit tax payable',                                                       formLine: 185, group: 'TAX', computed: true, sectors: ['BANK'] },
  { masterLine: 39, description: 'Foreign-source tax',                                                                formLine: 190, group: 'TAX', sectors: ['BANK'] },
  { masterLine: 40, description: 'Total tax incl. foreign-source',                                                    formLine: 195, group: 'TAX', computed: true, sectors: ['BANK'] },
  { masterLine: 41, description: 'Excess MAT prior year',                                                             formLine: 200, group: 'TAX', sectors: ['BANK'] },
  { masterLine: 42, description: 'MAT carryforward share',                                                            formLine: 205, group: 'TAX', sectors: ['BANK'] },
  { masterLine: 43, description: 'MAT allocated',                                                                     formLine: 210, group: 'TAX', sectors: ['BANK'] },
  { masterLine: 44, description: 'Deductible amount',                                                                 formLine: 215, group: 'TAX', sectors: ['BANK'] },
  { masterLine: 45, description: 'Excess MAT this year',                                                              formLine: 220, group: 'TAX', sectors: ['BANK'] },
  { masterLine: 46, description: 'MAT available',                                                                     formLine: 225, group: 'TAX', sectors: ['BANK'] },
  { masterLine: 47, description: 'MAT credit utilised',                                                               formLine: 230, group: 'TAX', sectors: ['BANK'] },
  { masterLine: 48, description: 'Tax Payable',                                                                       formLine: 235, group: 'TAX', computed: true, sectors: ['BANK'] },
  { masterLine: 49, description: 'MAT carried forward',                                                               formLine: 240, group: 'TAX', sectors: ['BANK'] },
  { masterLine: 50, description: 'Quarterly Advance Payment',                                                         formLine: 245, group: 'CREDIT', sectors: ['BANK'] },
  { masterLine: 51, description: 'Withholding Tax domestic',                                                          formLine: 250, group: 'CREDIT', sectors: ['BANK'] },
  { masterLine: 52, description: 'Withholding Tax import',                                                            formLine: 255, group: 'CREDIT', sectors: ['BANK'] },
  { masterLine: 53, description: 'Total credits',                                                                     formLine: 260, group: 'CREDIT', computed: true, sectors: ['BANK'] },
  { masterLine: 54, description: 'Net Tax Due/Refundable',                                                            formLine: 265, group: 'CREDIT', computed: true, sectors: ['BANK'] },
  { masterLine: 55, description: 'Net Tax Due',                                                                       formLine: 266, group: 'CREDIT', sectors: ['BANK'] },
  { masterLine: 56, description: 'Refundable advance',                                                                formLine: 270, group: 'REFUND', sectors: ['BANK'] },
  { masterLine: 57, description: 'Advance verified/refunded',                                                         formLine: 271, group: 'REFUND', sectors: ['BANK'] },
  { masterLine: 58, description: 'Total refund',                                                                      formLine: 275, group: 'REFUND', computed: true, sectors: ['BANK'] },
  { masterLine: 59, description: 'Amount verified/refunded',                                                          formLine: 276, group: 'REFUND', computed: true, sectors: ['BANK'] },

  // ════════════════════════════════════════════════════════════════════════════════
  // INSURANCE — master lines 1–55 (form lines 5–261)
  // Insurance uses its own line numbering (1–55), not shared with General/Bank
  // ════════════════════════════════════════════════════════════════════════════════
  { masterLine: 1,  description: 'Gross premium income',                                                              formLine: 5,  group: 'INCOME', sectors: ['INSURANCE'] },
  { masterLine: 2,  description: 'Commission calculation income',                                                     formLine: 10, group: 'INCOME', sectors: ['INSURANCE'] },
  { masterLine: 3,  description: 'Commission income',                                                                 formLine: 15, group: 'INCOME', sectors: ['INSURANCE'] },
  { masterLine: 4,  description: 'Income not subject to MAT',                                                         formLine: 20, group: 'INCOME', sectors: ['INSURANCE'] },
  { masterLine: 5,  description: 'Other taxable income',                                                              formLine: 25, group: 'INCOME', sectors: ['INSURANCE'] },
  { masterLine: 6,  description: 'Non Taxable income',                                                                formLine: 30, group: 'INCOME', sectors: ['INSURANCE'] },
  { masterLine: 7,  description: 'Total income',                                                                      formLine: 35, group: 'INCOME', computed: true, sectors: ['INSURANCE'] },
  { masterLine: 8,  description: 'Basis for business profit tax',                                                     formLine: 40, group: 'INCOME', sectors: ['INSURANCE'] },
  { masterLine: 9,  description: 'Basis for MAT',                                                                     formLine: 45, group: 'INCOME', sectors: ['INSURANCE'] },
  { masterLine: 10, description: 'Cost of services',                                                                  formLine: 50, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 11, description: 'Gross profit/loss',                                                                 formLine: 55, group: 'EXPENSE', computed: true, sectors: ['INSURANCE'] },
  { masterLine: 12, description: 'Selling & distribution',                                                            formLine: 60, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 13, description: 'Salaries and wages',                                                                formLine: 65, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 14, description: 'Other employee expenses',                                                           formLine: 70, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 15, description: 'Repair & maintenance',                                                              formLine: 75, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 16, description: 'Investment expenses',                                                               formLine: 80, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 17, description: 'Foreign technical fees',                                                            formLine: 85, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 18, description: 'Utilities',                                                                         formLine: 90, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 19, description: 'Transportation',                                                                    formLine: 95, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 20, description: 'Rental',                                                                            formLine: 100, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 21, description: 'Interest',                                                                          formLine: 105, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 22, description: 'Depreciation',                                                                      formLine: 110, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 23, description: 'Amortisation',                                                                      formLine: 115, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 24, description: 'Deductible licence fees',                                                           formLine: 120, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 25, description: 'Donations',                                                                         formLine: 125, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 26, description: 'Admin expenses',                                                                    formLine: 130, group: 'EXPENSE', sectors: ['INSURANCE'] },
  { masterLine: 27, description: 'Total expenses',                                                                    formLine: 135, group: 'EXPENSE', computed: true, sectors: ['INSURANCE'] },
  { masterLine: 28, description: 'Net profit/loss',                                                                   formLine: 140, group: 'TOTAL', computed: true, sectors: ['INSURANCE'] },
  { masterLine: 29, description: 'Loss carried forward',                                                              formLine: 145, group: 'TOTAL', sectors: ['INSURANCE'] },
  { masterLine: 30, description: 'Loss carried back',                                                                 formLine: 150, group: 'TOTAL', sectors: ['INSURANCE'] },
  { masterLine: 31, description: 'Taxable income',                                                                    formLine: 155, group: 'TOTAL', computed: true, sectors: ['INSURANCE'] },
  { masterLine: 32, description: 'Business profit tax',                                                               formLine: 160, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 33, description: 'MAT income tax',                                                                    formLine: 165, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 34, description: 'Tax payable',                                                                       formLine: 170, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 35, description: 'Foreign-source tax',                                                                formLine: 175, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 36, description: 'Total tax',                                                                         formLine: 180, group: 'TAX', computed: true, sectors: ['INSURANCE'] },
  { masterLine: 37, description: 'Excess MAT prior year',                                                             formLine: 185, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 38, description: 'MAT carryforward share',                                                            formLine: 190, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 39, description: 'MAT allocated',                                                                     formLine: 195, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 40, description: 'Deductible amount',                                                                 formLine: 200, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 41, description: 'Excess MAT this year',                                                              formLine: 205, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 42, description: 'MAT available',                                                                     formLine: 210, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 43, description: 'MAT credit utilised',                                                               formLine: 215, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 44, description: 'Tax Payable',                                                                       formLine: 220, group: 'TAX', computed: true, sectors: ['INSURANCE'] },
  { masterLine: 45, description: 'MAT carried forward',                                                               formLine: 225, group: 'TAX', sectors: ['INSURANCE'] },
  { masterLine: 46, description: 'Quarterly Advance Payment',                                                         formLine: 230, group: 'CREDIT', sectors: ['INSURANCE'] },
  { masterLine: 47, description: 'Withholding Tax domestic',                                                          formLine: 235, group: 'CREDIT', sectors: ['INSURANCE'] },
  { masterLine: 48, description: 'Withholding Tax import',                                                            formLine: 240, group: 'CREDIT', sectors: ['INSURANCE'] },
  { masterLine: 49, description: 'Total credits',                                                                     formLine: 245, group: 'CREDIT', computed: true, sectors: ['INSURANCE'] },
  { masterLine: 50, description: 'Net Tax Due/Refundable',                                                            formLine: 250, group: 'CREDIT', computed: true, sectors: ['INSURANCE'] },
  { masterLine: 51, description: 'Net Tax Due',                                                                       formLine: 251, group: 'CREDIT', sectors: ['INSURANCE'] },
  { masterLine: 52, description: 'Refundable advance',                                                                formLine: 255, group: 'REFUND', sectors: ['INSURANCE'] },
  { masterLine: 53, description: 'Advance verified/refunded',                                                         formLine: 256, group: 'REFUND', sectors: ['INSURANCE'] },
  { masterLine: 54, description: 'Total refund',                                                                      formLine: 260, group: 'REFUND', computed: true, sectors: ['INSURANCE'] },
  { masterLine: 55, description: 'Amount verified/refunded',                                                          formLine: 261, group: 'REFUND', computed: true, sectors: ['INSURANCE'] },
] as const;

// ════════════════════════════════════════════════════════════════════════════════
// Get the line definitions applicable to a given sector
// ════════════════════════════════════════════════════════════════════════════════

export function getScheduleCLinesForSector(sector: ScheduleCSector): ScheduleCLineDef[] {
  return SCHEDULE_C_LINE_DEFS.filter(d => !d.sectors || d.sectors.includes(sector));
}

/** Get the printed form line number for a master line on a given sector. */
export function getScheduleCFormLine(sector: ScheduleCSector, masterLine: number): number | undefined {
  const def = SCHEDULE_C_LINE_DEFS.find(d =>
    d.masterLine === masterLine && (!d.sectors || d.sectors.includes(sector))
  );
  return def?.formLine;
}

// ════════════════════════════════════════════════════════════════════════════════
// Taxpayer Information (Section 1) — identical across all variants
// ════════════════════════════════════════════════════════════════════════════════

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

// ════════════════════════════════════════════════════════════════════════════════
// Line item value (user-entered ETB amount)
// ════════════════════════════════════════════════════════════════════════════════

export interface ScheduleCLineValue {
  masterLine: number;
  valueCents: number;   // exact santim
  formLine: number;
  description: string;
  computed: boolean;
  sector: ScheduleCSector;
}

// ════════════════════════════════════════════════════════════════════════════════
// Full declaration payload (what is submitted / persisted)
// ════════════════════════════════════════════════════════════════════════════════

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

// ════════════════════════════════════════════════════════════════════════════════
// Computation result — totals and derived values
// ════════════════════════════════════════════════════════════════════════════════

export interface ScheduleCComputation {
  sector: ScheduleCSector;
  formType: ScheduleCFormType;
  year: number;
  /** All line results including computed totals, keyed by master line. */
  lines: Record<number, { valueCents: number; formLine: number; description: string; computed: boolean }>;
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
  netTaxDueCentsRounded: number;  // line 55/271/251 variant
  totalRefundCents: number;
  /** Validation errors (empty = valid). */
  errors: string[];
}

// ════════════════════════════════════════════════════════════════════════════════
// Helper: create an empty line value
// ════════════════════════════════════════════════════════════════════════════════

export function emptyScheduleCLineValue(
  sector: ScheduleCSector,
  masterLine: number,
): ScheduleCLineValue {
  const def = SCHEDULE_C_LINE_DEFS.find(d =>
    d.masterLine === masterLine && (!d.sectors || d.sectors.includes(sector))
  );
  if (!def) {
    throw new Error(`No line definition for masterLine ${masterLine} on sector ${sector}`);
  }
  return {
    masterLine,
    valueCents: 0,
    formLine: def.formLine,
    description: def.description,
    computed: !!def.computed,
    sector,
  };
}

// ════════════════════════════════════════════════════════════════════════════════
// Initialize all line values for a sector (all zeros)
// ════════════════════════════════════════════════════════════════════════════════

export function initScheduleCLines(sector: ScheduleCSector): Record<number, ScheduleCLineValue> {
  const lines: Record<number, ScheduleCLineValue> = {};
  for (const def of getScheduleCLinesForSector(sector)) {
    lines[def.masterLine] = emptyScheduleCLineValue(sector, def.masterLine);
  }
  return lines;
}

// ════════════════════════════════════════════════════════════════════════════════
// Convert ETB decimal (user input) to santim cents
// ════════════════════════════════════════════════════════════════════════════════

export function etbToCents(etb: number | string): number {
  return toCents(etb);
}

export function centsToEtb(cents: number): number {
  return fromCents(cents);
}

// (Types are exported at their declaration sites above.)
