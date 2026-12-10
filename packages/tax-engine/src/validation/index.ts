/**
 * @ovds/tax-engine/validation — Tax Validation Rules
 *
 * Pure validation functions for tax computations.
 * No side effects, no I/O, fully testable.
 */

import { Decimal } from 'decimal.js';
import type { ValidationResult, ValidationRule, ValidationContext } from '../types';

export type ValidationRuleFn = (context: ValidationContext) => ValidationResult | null;

/**
 * Create a validation rule
 */
export function createRule(
  name: string,
  check: ValidationRuleFn,
  severity: 'error' | 'warning' = 'error'
): ValidationRule {
  return { name, check, severity };
}

/**
 * Run all validation rules against a context
 */
export function validateAll(
  context: ValidationContext,
  rules: ValidationRule[]
): ValidationResult[] {
  const results: ValidationResult[] = [];

  for (const rule of rules) {
    const result = rule.check(context);
    if (result) {
      results.push({ ...result, rule: rule.name, severity: rule.severity });
    }
  }

  return results;
}

/**
 * Check if all validations pass (no errors)
 */
export function isValid(results: ValidationResult[]): boolean {
  return !results.some(r => r.severity === 'error');
}

/**
 * Get only error results
 */
export function getErrors(results: ValidationResult[]): ValidationResult[] {
  return results.filter(r => r.severity === 'error');
}

/**
 * Get only warning results
 */
export function getWarnings(results: ValidationResult[]): ValidationResult[] {
  return results.filter(r => r.severity === 'warning');
}

/**
 * Common validation rules
 */
function toDecimal(value: unknown): Decimal {
  if (typeof value === 'boolean') return new Decimal(0);
  return new Decimal(value as DecimalSource);
}

type DecimalSource = Decimal | number | string;

export const commonRules = {
  positiveAmount: createRule(
    'positiveAmount',
    (ctx) => {
      const amount = toDecimal(ctx.amount);
      if (amount.lt(0)) {
        return { valid: false, message: 'Amount must be positive' };
      }
      return null;
    }
  ),

  nonZeroAmount: createRule(
    'nonZeroAmount',
    (ctx) => {
      const amount = toDecimal(ctx.amount);
      if (amount.isZero()) {
        return { valid: false, message: 'Amount must not be zero' };
      }
      return null;
    }
  ),

  maxAmount: (max: Decimal | number | string) =>
    createRule(
      `maxAmount_${max}`,
      (ctx) => {
        const amount = toDecimal(ctx.amount);
        if (amount.gt(new Decimal(max))) {
          return { valid: false, message: `Amount must not exceed ${max}` };
        }
        return null;
      }
    ),

  requiredField: (field: string) =>
    createRule(
      `required_${field}`,
      (ctx) => {
        if (ctx[field] === undefined || ctx[field] === null || ctx[field] === '') {
          return { valid: false, message: `${field} is required` };
        }
        return null;
      }
    ),

  dateNotFuture: createRule(
    'dateNotFuture',
    (ctx) => {
      const date = new Date(ctx.date as string);
      const now = new Date();
      if (date > now) {
        return { valid: false, message: 'Date cannot be in the future' };
      }
      return null;
    }
  ),

  dateRange: (min: Date, max: Date) =>
    createRule(
      `dateRange_${min.getTime()}_${max.getTime()}`,
      (ctx) => {
        const date = new Date(ctx.date as string);
        if (date < min || date > max) {
          return { valid: false, message: `Date must be between ${min.toISOString()} and ${max.toISOString()}` };
        }
        return null;
      }
    ),
};

// Types are imported from '../types' - no re-export to avoid conflicts