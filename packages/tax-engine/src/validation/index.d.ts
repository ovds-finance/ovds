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
export declare function createRule(name: string, check: ValidationRuleFn, severity?: 'error' | 'warning'): ValidationRule;
/**
 * Run all validation rules against a context
 */
export declare function validateAll(context: ValidationContext, rules: ValidationRule[]): ValidationResult[];
/**
 * Check if all validations pass (no errors)
 */
export declare function isValid(results: ValidationResult[]): boolean;
/**
 * Get only error results
 */
export declare function getErrors(results: ValidationResult[]): ValidationResult[];
/**
 * Get only warning results
 */
export declare function getWarnings(results: ValidationResult[]): ValidationResult[];
export declare const commonRules: {
    positiveAmount: ValidationRule;
    nonZeroAmount: ValidationRule;
    maxAmount: (max: Decimal | number | string) => ValidationRule;
    requiredField: (field: string) => ValidationRule;
    dateNotFuture: ValidationRule;
    dateRange: (min: Date, max: Date) => ValidationRule;
};
