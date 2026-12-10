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
export * from './constants';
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
export * from './validation';
export * from './documents';
export * from './core';
export { Decimal } from 'decimal.js';
export declare const VERSION = "1.0.0";
export declare const TAX_ENGINE_NAME = "@ovds/tax-engine";
import type { FilingPeriod, TaxpayerProfile, FilingSummary } from './types';
/**
 * Compute a comprehensive filing summary for a taxpayer in a given period.
 * This is a convenience function that orchestrates all tax engines.
 */
export declare function computeFilingSummary(period: FilingPeriod, taxpayer: TaxpayerProfile, inputs: {
    vat?: {
        outputVat: number;
        inputVat: number;
    };
    whtLines?: Array<{
        grossAmount: number;
        category: string;
        isNonResident?: boolean;
    }>;
    bit?: {
        taxableProfit: number;
        annualRevenue?: number;
        isCorporate: boolean;
    };
    tot?: {
        goodsAmount: number;
        servicesAmount: number;
        constructionAmount?: number;
    };
    drrfLines?: Array<{
        amount: number;
        category: string;
    }>;
    exciseLines?: Array<{
        amount: number;
        category: string;
    }>;
    penalties?: {
        taxDue: number;
        daysLate: number;
        underDeclaredAmount?: number;
        isFalseReturn?: boolean;
        hasFiledReturn?: boolean;
        isObstruction?: boolean;
        isNonCompliant?: boolean;
    };
}): Promise<FilingSummary>;
