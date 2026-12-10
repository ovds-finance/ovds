/**
 * @ovds/tax-engine — Ethiopian Tax Calculation Engine
 *
 * Single source of truth for all Ethiopian tax/VAT rules and calculations.
 * Consolidates: VAT, WHT, BIT/CIT, TOT, DRRF, Excise, Stamp Duty, Import,
 * Penalties, Interest, Schedule C, Validation, and all constants.
 *
 * Pure functions, no side effects, no I/O, fully testable.
 * Uses Decimal.js for exact monetary arithmetic.
 */

// -- Constants ---------------------------------------------------------------
export * from './constants';

// -- Core Engines (new modular structure with Decimal.js) --------------------
export * from './vat';
export * from './wht';
export * from './bit';
export * from './tot';
export * from './drrf';
export * from './excise';
export * from './stamp-duty';
export * from './import';
export * from './penalties';
export * from './interest';

// -- Validation --------------------------------------------------------------
export * from './validation';

// -- Document-level computations (existing, proven) --------------------------
export * from './documents';

// -- Core utilities (existing, proven) ---------------------------------------
export * from './core';

// -- Decimal.js (for consumers that need exact arithmetic) -------------------
export { Decimal } from 'decimal.js';

// -- Version -----------------------------------------------------------------
export const VERSION = '1.0.0';
export const TAX_ENGINE_NAME = '@ovds/tax-engine';

// -- Aggregate computation helpers -------------------------------------------

import { Decimal } from 'decimal.js';
import type {
  FilingPeriod,
  TaxpayerProfile,
  FilingSummary,
  NetVatResult,
  WhtResult,
  CorporateBitResult,
  IndividualBitResult,
  TotResult,
  DrrfResult,
  ExciseResult,
  PenaltyResult,
  InterestResult,
} from './types';

import { calculateNetVat } from './vat';
import { calculateWht, calculateWhtForLines } from './wht';
import { calculateCorporateBit, calculateIndividualBit } from './bit';
import { calculateTot } from './tot';
import { calculateDrrf, calculateDrrfForLines } from './drrf';
import { calculateExcise, calculateExciseForLines } from './excise';
import { calculateStampDuty } from './stamp-duty';
import { calculateImportSurtax } from './import';
import { calculatePenalties } from './penalties';
import { calculateInterest } from './interest';

/**
 * Compute a comprehensive filing summary for a taxpayer in a given period.
 * This is a convenience function that orchestrates all tax engines.
 */
export async function computeFilingSummary(
  period: FilingPeriod,
  taxpayer: TaxpayerProfile,
  inputs: {
    vat?: { outputVat: number; inputVat: number };
    whtLines?: Array<{ grossAmount: number; category: string; isNonResident?: boolean }>;
    bit?: { taxableProfit: number; annualRevenue?: number; isCorporate: boolean };
    tot?: { goodsAmount: number; servicesAmount: number; constructionAmount?: number };
    drrfLines?: Array<{ amount: number; category: string }>;
    exciseLines?: Array<{ amount: number; category: string }>;
    penalties?: {
      taxDue: number;
      daysLate: number;
      underDeclaredAmount?: number;
      isFalseReturn?: boolean;
      hasFiledReturn?: boolean;
      isObstruction?: boolean;
      isNonCompliant?: boolean;
    };
  }
): Promise<FilingSummary> {
  const summary: FilingSummary = {
    period,
    taxpayer,
    totalPayable: new Decimal(0),
  };

  // VAT
  if (inputs.vat) {
    const vatResult = calculateNetVat(inputs.vat);
    summary.vat = vatResult;
    summary.totalPayable = summary.totalPayable.plus(vatResult.netVatPayable);
  }

  // WHT
  if (inputs.whtLines?.length) {
    summary.wht = calculateWhtForLines(
      inputs.whtLines.map(l => ({
        grossAmount: l.grossAmount,
        category: l.category as any,
        isNonResident: l.isNonResident,
      }))
    );
  }

  // BIT
  if (inputs.bit) {
    if (inputs.bit.isCorporate) {
      summary.bit = calculateCorporateBit({
        taxableProfit: inputs.bit.taxableProfit,
        annualRevenue: inputs.bit.annualRevenue,
      });
      summary.totalPayable = summary.totalPayable.plus(summary.bit.taxPayable);
    } else {
      summary.bit = calculateIndividualBit(inputs.bit.taxableProfit);
      summary.totalPayable = summary.totalPayable.plus(summary.bit.tax);
    }
  }

  // TOT
  if (inputs.tot) {
    summary.tot = calculateTot({
      goodsAmount: inputs.tot.goodsAmount,
      servicesAmount: inputs.tot.servicesAmount,
      constructionAmount: inputs.tot.constructionAmount,
    });
    summary.totalPayable = summary.totalPayable.plus(summary.tot.totalTot);
  }

  // DRRF
  if (inputs.drrfLines?.length) {
    summary.drrf = calculateDrrfForLines(
      inputs.drrfLines.map(l => ({ amount: l.amount, category: l.category as any }))
    );
    summary.totalPayable = summary.totalPayable.plus(
      summary.drrf.reduce((sum, d) => sum.plus(d.levyAmount), new Decimal(0))
    );
  }

  // Excise
  if (inputs.exciseLines?.length) {
    summary.excise = calculateExciseForLines(
      inputs.exciseLines.map(l => ({ amount: l.amount, category: l.category as any }))
    );
    summary.totalPayable = summary.totalPayable.plus(
      summary.excise.reduce((sum, e) => sum.plus(e.exciseAmount), new Decimal(0))
    );
  }

  // Penalties + Interest
  if (inputs.penalties) {
    summary.penalties = calculatePenalties(inputs.penalties);
    summary.totalPayable = summary.totalPayable.plus(summary.penalties.totalPenalty);

    summary.interest = calculateInterest({
      taxDue: inputs.penalties.taxDue,
      daysLate: inputs.penalties.daysLate,
    });
    summary.totalPayable = summary.totalPayable.plus(summary.interest.interestAmount);
  }

  return summary;
}