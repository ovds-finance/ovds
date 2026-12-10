/**
 * schedule-c.ts — Schedule C Business Income Tax Declaration computation engine.
 *
 * Exact santim integer arithmetic (see money.ts). Computes derived totals for
 * computed (read-only) lines and runs sector-specific validations.
 *
 * Computed lines per sector:
 *   GENERAL_COMMERCIAL: 10, 14, 30, 32, 35, 36, 37, 38, 40, 48, 53, 54, 58, 59
 *   BANK:               10, 14, 30, 31, 34, 36, 38, 40, 48, 53, 54, 58, 59
 *   INSURANCE:          7, 11, 27, 28, 31, 36, 44, 49, 50, 54, 55
 *
 * Validation rules (Consolidated forms only):
 *   BANK:     line 57 ≤ line 56; line 58 ≤ line 56 − line 57
 *   INSURANCE: line 53 ≤ line 52; line 55 ≤ line 54 − line 53
 */

import {
  assertCents,
  applyRateToCents,
  sumCents,
  toCents,
} from './money';
import {
  ScheduleCComputation,
  ScheduleCDeclaration,
  ScheduleCSector,
  ScheduleCFormType,
  getScheduleCLinesForSector,
  SCHEDULE_C_LINE_DEFS,
  emptyScheduleCLineValue,
  initScheduleCLines,
} from './schedule-c.types';

const BIT_RATE = 0.30;
const MAT_RATE = 0.025;

/** Helper: sum line values for a set of master lines. */
function sumLines(
  lines: Record<number, { valueCents: number }>,
  masterLines: number[],
): number {
  return sumCents(masterLines.map((ml) => lines[ml]?.valueCents ?? 0));
}

/** Helper: get a line value, defaulting to 0. */
function getLine(
  lines: Record<number, { valueCents: number }>,
  masterLine: number,
): number {
  return lines[masterLine]?.valueCents ?? 0;
}

/**
 * Compute a Schedule C declaration. Returns derived totals for computed lines
 * plus validation errors.
 *
 * User-entered (non-computed) lines are taken as-is from `declaration.lines`.
 * Computed lines are overwritten with derived values.
 */
export function computeScheduleC(
  declaration: ScheduleCDeclaration,
): ScheduleCComputation {
  const sector = declaration.sector;
  const lines = declaration.lines;
  const errors: string[] = [];

  // Build result line map, starting from user values.
  const resultLines: Record<number, { valueCents: number; formLine: number; description: string; computed: boolean }> = {};

  for (const def of getScheduleCLinesForSector(sector)) {
    const existing = lines[def.masterLine];
    resultLines[def.masterLine] = {
      valueCents: existing?.valueCents ?? 0,
      formLine: def.formLine,
      description: def.description,
      computed: !!def.computed,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // GENERAL / COMMERCIAL computation
  // ═══════════════════════════════════════════════════════════════════════════════
  if (sector === 'GENERAL_COMMERCIAL') {
    // Line 10: Total income = sum of lines 1–9
    const totalIncome = sumLines(lines, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    resultLines[10].valueCents = totalIncome;

    // Line 14: Gross profit/loss = line 10 − line 13 (COGS)
    const grossProfit = totalIncome - getLine(lines, 13);
    resultLines[14].valueCents = grossProfit;

    // Line 30: Total expenses = sum of lines 15–29
    const totalExpenses = sumLines(lines, [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]);
    resultLines[30].valueCents = totalExpenses;

    // Line 32: Net profit/loss = gross profit − total expenses
    const netProfit = grossProfit - totalExpenses;
    resultLines[32].valueCents = netProfit;

    // Line 35: Taxable business income = net profit − loss carried forward + loss carried back
    const taxableIncome = netProfit - getLine(lines, 33) + getLine(lines, 34);
    resultLines[35].valueCents = taxableIncome;

    // Line 36: BIT at standard rate = taxable income × 30%
    const bitStandard = applyRateToCents(taxableIncome, BIT_RATE);
    resultLines[36].valueCents = bitStandard;

    // Line 37: MAT = income basis for MAT (line 12) × 2.5%
    const matAmount = applyRateToCents(getLine(lines, 12), MAT_RATE);
    resultLines[37].valueCents = matAmount;

    // Line 38: Business profit tax payable = MAX(BIT standard, MAT)
    const bizTaxPayable = Math.max(bitStandard, matAmount);
    resultLines[38].valueCents = bizTaxPayable;

    // Line 40: Total tax incl foreign-source = line 38 + line 39
    const totalTax = bizTaxPayable + getLine(lines, 39);
    resultLines[40].valueCents = totalTax;

    // Line 48: Tax Payable = total tax − MAT credit utilised (line 47) ... 
    // Actually line 48 is "Tax Payable" which = total tax (line 40) - credits
    const taxPayable = Math.max(0, totalTax - getLine(lines, 47));
    resultLines[48].valueCents = taxPayable;

    // Line 53: Total credits = line 50 + line 51 + line 52
    const totalCredits = getLine(lines, 50) + getLine(lines, 51) + getLine(lines, 52);
    resultLines[53].valueCents = totalCredits;

    // Line 54: Net Tax Due/Refundable = total tax (line 40) - total credits (line 53)
    const netTaxDue = totalTax - totalCredits;
    resultLines[54].valueCents = netTaxDue;

    // Line 55: Net Tax Due = same as line 54 (when positive)
    resultLines[55].valueCents = Math.max(0, netTaxDue);

    // Line 58: Total refund = if net tax due < 0, absolute value, else 0
    const totalRefund = netTaxDue < 0 ? -netTaxDue : 0;
    resultLines[58].valueCents = totalRefund;

    // Line 59: Amount verified/refunded excl advance = total refund - advance verified (line 57)
    const amountVerifiedExclAdvance = totalRefund - getLine(lines, 57);
    resultLines[59].valueCents = Math.max(0, amountVerifiedExclAdvance);
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // BANK computation
  // ═══════════════════════════════════════════════════════════════════════════════
  if (sector === 'BANK') {
    // Line 10: Total income from services = sum of lines 1–9
    const totalIncome = sumLines(lines, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    resultLines[10].valueCents = totalIncome;

    // Line 14: Gross Profit/Loss = line 10 − line 13 (Cost of Service)
    const grossProfit = totalIncome - getLine(lines, 13);
    resultLines[14].valueCents = grossProfit;

    // Line 30: Total Expenses = sum of lines 15–29
    const totalExpenses = sumLines(lines, [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]);
    resultLines[30].valueCents = totalExpenses;

    // Line 31: Net profit/loss = gross profit − total expenses
    const netProfit = grossProfit - totalExpenses;
    resultLines[31].valueCents = netProfit;

    // Line 34: Taxable income / Total Loss = net profit − loss carried forward + loss carried back
    const taxableIncome = netProfit - getLine(lines, 32) + getLine(lines, 33);
    resultLines[34].valueCents = taxableIncome;

    // Line 36: Business profit tax standard rate = taxable income × 30%
    const bitStandard = applyRateToCents(taxableIncome, BIT_RATE);
    resultLines[36].valueCents = bitStandard;

    // Line 38: Business profit tax payable = MAX(BIT standard, MAT)
    const matAmount = applyRateToCents(getLine(lines, 12), MAT_RATE);
    const bizTaxPayable = Math.max(bitStandard, matAmount);
    resultLines[38].valueCents = bizTaxPayable;

    // Line 40: Total tax incl foreign-source = line 38 + line 39
    const totalTax = bizTaxPayable + getLine(lines, 39);
    resultLines[40].valueCents = totalTax;

    // Line 48: Tax Payable
    const taxPayable = Math.max(0, totalTax - getLine(lines, 47));
    resultLines[48].valueCents = taxPayable;

    // Line 53: Total credits = line 50 + line 51 + line 52
    const totalCredits = getLine(lines, 50) + getLine(lines, 51) + getLine(lines, 52);
    resultLines[53].valueCents = totalCredits;

    // Line 54: Net Tax Due/Refundable = total tax - total credits
    const netTaxDue = totalTax - totalCredits;
    resultLines[54].valueCents = netTaxDue;

    // Line 58: Total refund
    const totalRefund = netTaxDue < 0 ? -netTaxDue : 0;
    resultLines[58].valueCents = totalRefund;

    // Line 59: Amount verified/refunded = total refund - advance verified/refunded (line 57)
    const amountVerified = totalRefund - getLine(lines, 57);
    resultLines[59].valueCents = Math.max(0, amountVerified);
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // INSURANCE computation
  // ═══════════════════════════════════════════════════════════════════════════════
  if (sector === 'INSURANCE') {
    // Line 7: Total income = sum of lines 1–6
    const totalIncome = sumLines(lines, [1, 2, 3, 4, 5, 6]);
    resultLines[7].valueCents = totalIncome;

    // Line 11: Gross profit/loss = line 7 − line 10 (Cost of services)
    const grossProfit = totalIncome - getLine(lines, 10);
    resultLines[11].valueCents = grossProfit;

    // Line 27: Total expenses = sum of lines 12–26
    const totalExpenses = sumLines(lines, [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]);
    resultLines[27].valueCents = totalExpenses;

    // Line 28: Net profit/loss = gross profit − total expenses
    const netProfit = grossProfit - totalExpenses;
    resultLines[28].valueCents = netProfit;

    // Line 31: Taxable income = net profit − loss carried forward + loss carried back
    const taxableIncome = netProfit - getLine(lines, 29) + getLine(lines, 30);
    resultLines[31].valueCents = taxableIncome;

    // Line 36: Total tax = MAX(business profit tax, MAT) + foreign-source tax
    const bizTax = applyRateToCents(taxableIncome, BIT_RATE);
    const matAmount = applyRateToCents(getLine(lines, 9), MAT_RATE);
    const taxPayable = Math.max(bizTax, matAmount);
    const totalTax = taxPayable + getLine(lines, 35);
    resultLines[36].valueCents = totalTax;

    // Line 44: Tax Payable = total tax - MAT credit utilised (line 43)
    const finalTaxPayable = Math.max(0, totalTax - getLine(lines, 43));
    resultLines[44].valueCents = finalTaxPayable;

    // Line 49: Total credits = line 46 + line 47 + line 48
    const totalCredits = getLine(lines, 46) + getLine(lines, 47) + getLine(lines, 48);
    resultLines[49].valueCents = totalCredits;

    // Line 50: Net Tax Due/Refundable = total tax - total credits
    const netTaxDue = totalTax - totalCredits;
    resultLines[50].valueCents = netTaxDue;

    // Line 54: Total refund
    const totalRefund = netTaxDue < 0 ? -netTaxDue : 0;
    resultLines[54].valueCents = totalRefund;

    // Line 55: Amount verified/refunded = total refund - advance verified/refunded (line 53)
    const amountVerified = totalRefund - getLine(lines, 53);
    resultLines[55].valueCents = Math.max(0, amountVerified);
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Validation rules (Consolidated forms only)
  // ═══════════════════════════════════════════════════════════════════════════════
  if (declaration.formType === 'CONSOLIDATED') {
    if (sector === 'BANK') {
      // Line 57 (Advance verified/refunded, master 57): max up to line 56 (Refundable advance, master 56)
      const line57 = getLine(resultLines, 57);
      const line56 = getLine(resultLines, 56);
      if (line57 > line56) {
        errors.push(
          `Line 57 (Advance verified/refunded, form line ${resultLines[57].formLine}) ` +
          `exceeds line 56 (Refundable advance, form line ${resultLines[56].formLine}). ` +
          `Max allowed: ${line56 / 100} ETB.`,
        );
      }

      // Line 58 (Total refund, master 58): max up to line 56 − line 57
      const line58 = getLine(resultLines, 58);
      const maxRefund = Math.max(0, line56 - line57);
      if (line58 > maxRefund) {
        errors.push(
          `Line 58 (Total refund, form line ${resultLines[58].formLine}) ` +
          `exceeds line 56 − line 57 (form lines ${resultLines[56].formLine} − ${resultLines[57].formLine}). ` +
          `Max allowed: ${maxRefund / 100} ETB.`,
        );
      }
    }

    if (sector === 'INSURANCE') {
      // Line 53 (Advance verified/refunded, master 53): max up to line 52 (Refundable advance, master 52)
      const line53 = getLine(resultLines, 53);
      const line52 = getLine(resultLines, 52);
      if (line53 > line52) {
        errors.push(
          `Line 53 (Advance verified/refunded, form line ${resultLines[53].formLine}) ` +
          `exceeds line 52 (Refundable advance, form line ${resultLines[52].formLine}). ` +
          `Max allowed: ${line52 / 100} ETB.`,
        );
      }

      // Line 55 (Amount verified/refunded, master 55): max up to line 54 − line 53
      const line55 = getLine(resultLines, 55);
      const maxAmountVerified = Math.max(0, getLine(resultLines, 54) - line53);
      if (line55 > maxAmountVerified) {
        errors.push(
          `Line 55 (Amount verified/refunded, form line ${resultLines[55].formLine}) ` +
          `exceeds line 54 − line 53 (form lines ${resultLines[54].formLine} − ${resultLines[53].formLine}). ` +
          `Max allowed: ${maxAmountVerified / 100} ETB.`,
        );
      }
    }
  }

  // Aggregate totals for the result
  const totalIncomeCents = sector === 'INSURANCE'
    ? getLine(resultLines, 7)
    : getLine(resultLines, 10);

  const totalExpensesCents = sector === 'INSURANCE'
    ? getLine(resultLines, 27)
    : getLine(resultLines, 30);

  const netProfitLossCents = sector === 'INSURANCE'
    ? getLine(resultLines, 28)
    : sector === 'BANK'
      ? getLine(resultLines, 31)
      : getLine(resultLines, 32);

  const taxableIncomeCents = sector === 'INSURANCE'
    ? getLine(resultLines, 31)
    : sector === 'BANK'
      ? getLine(resultLines, 34)
      : getLine(resultLines, 35);

  const bitAtStandardRateCents = sector === 'INSURANCE'
    ? applyRateToCents(taxableIncomeCents, BIT_RATE)
    : getLine(resultLines, 36);

  const matAmountCents = applyRateToCents(
    sector === 'INSURANCE' ? getLine(lines, 9) : getLine(lines, 12),
    MAT_RATE,
  );

  const businessProfitTaxPayableCents = sector === 'INSURANCE'
    ? Math.max(bitAtStandardRateCents, matAmountCents)
    : getLine(resultLines, 38);

  const totalTaxInclForeignCents = sector === 'INSURANCE'
    ? getLine(resultLines, 36)
    : getLine(resultLines, 40);

  const totalCreditsCents = sector === 'INSURANCE'
    ? getLine(resultLines, 49)
    : getLine(resultLines, 53);

  const netTaxDueCents = sector === 'INSURANCE'
    ? getLine(resultLines, 50)
    : getLine(resultLines, 54);

  const netTaxDueCentsRounded = sector === 'INSURANCE'
    ? getLine(resultLines, 51)
    : getLine(resultLines, 55);

  const totalRefundCents = sector === 'INSURANCE'
    ? getLine(resultLines, 54)
    : getLine(resultLines, 58);

  return {
    sector,
    formType: declaration.formType,
    year: declaration.year,
    lines: resultLines,
    totalIncomeCents,
    totalExpensesCents,
    netProfitLossCents,
    taxableIncomeCents,
    bitAtStandardRateCents,
    matAmountCents,
    businessProfitTaxPayableCents,
    totalTaxInclForeignCents,
    totalCreditsCents,
    netTaxDueCents,
    netTaxDueCentsRounded,
    totalRefundCents,
    errors,
  };
}

/**
 * Validate a Schedule C declaration before submission.
 * Returns list of error strings (empty = valid).
 */
export function validateScheduleC(
  declaration: ScheduleCDeclaration,
): string[] {
  const errors: string[] = [];

  // Taxpayer info required fields
  const ti = declaration.taxpayerInfo;
  if (!ti.taxpayerName.trim()) errors.push('Taxpayer name is required (Field 1)');
  if (!ti.tin.trim()) errors.push('TIN is required (Field 3)');
  if (!ti.year.trim()) errors.push('Year is required (Field 8)');

  // All line values must be exact santim integers
  for (const def of getScheduleCLinesForSector(declaration.sector)) {
    const line = declaration.lines[def.masterLine];
    if (line) {
      try {
        assertCents(line.valueCents);
      } catch {
        errors.push(`Line ${def.masterLine} (form line ${def.formLine}): invalid amount`);
      }
    }
  }

  // Run computation to get cross-line validation errors
  const computation = computeScheduleC(declaration);
  errors.push(...computation.errors);

  return errors;
}

/**
 * Create a new empty Schedule C declaration for a sector/variant.
 */
export function createEmptyScheduleCDeclaration(
  companyId: string,
  sector: ScheduleCSector,
  formType: ScheduleCFormType,
  year: number,
): ScheduleCDeclaration {
  return {
    companyId,
    sector,
    formType,
    year,
    taxpayerInfo: {
      taxpayerName: '',
      region: '',
      zone: '',
      woreda: '',
      kebele: '',
      houseNumber: '',
      tin: '',
      taxAccountNumber: '',
      taxCenter: '',
      telephone: '',
      email: '',
      fax: '',
      year: String(year),
    },
    lines: initScheduleCLines(sector),
    status: 'DRAFT',
  };
}
