/**
 * IFRS 15 — Revenue from Contracts with Customers (5-step model).
 *
 * Step 1: Identify the contract with a customer
 * Step 2: Identify the performance obligations
 * Step 3: Determine the transaction price
 * Step 4: Allocate the transaction price to the obligations
 * Step 5: Recognise revenue when (or as) obligations are satisfied
 */

export interface Ifrs15LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export type Ifrs15RecognitionTiming = 'POINT_IN_TIME' | 'OVER_TIME' | 'MIXED';

export interface Ifrs15ContractInput {
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  currency: string;
  subtotal: number;
  vatAmount: number;
  discountAmount: number;
  totalAmount: number;
  status: string;
  isVatRegistered: boolean;
  vatRate: number;
  contractRef?: string | null;
  performanceObligation?: string | null;
  recognitionTiming?: string | null;
  variableConsideration?: number | null;
  hasWarranty?: boolean | null;
  warrantyProvision?: number | null;
  paymentTerms?: string | null;
  dueDate?: string | Date | null;
  items: Ifrs15LineItem[];
}

export interface Ifrs15StepResult {
  /** Whether this step's requirements are satisfied. */
  satisfied: boolean;
  notes: string;
}

export interface Ifrs15Analysis {
  /** Overall compliance verdict across all five steps. */
  isCompliant: boolean;
  steps: {
    step1: Ifrs15StepResult; // Contract identified
    step2: Ifrs15StepResult; // Performance obligations
    step3: Ifrs15StepResult; // Transaction price
    step4: Ifrs15StepResult; // Allocation
    step5: Ifrs15StepResult; // Recognition
  };
  /** Distinct performance obligations detected (from line items). */
  performanceObligation: string;
  recognitionTiming: Ifrs15RecognitionTiming;
  /** Transaction price excluding VAT (Step 3 output). */
  transactionPrice: number;
  /** Variable-consideration estimate constrained to the "highly probable" limit. */
  constrainedVariableConsideration: number;
  /** Warranty provision estimate when a warranty exists. */
  warrantyProvision: number;
  /** Allocation of the transaction price per obligation. */
  allocation: Array<{ obligation: string; amount: number; proportion: number }>;
  /** Human-readable issues found during analysis. */
  issues: string[];
  invoiceNumber: string;
}

function step1Contract(input: Ifrs15ContractInput): Ifrs15StepResult {
  const satisfied =
    !!input.invoiceNumber &&
    !!input.customerName &&
    Number(input.subtotal) > 0 &&
    !!input.status &&
    input.status !== 'DRAFT';
  return {
    satisfied,
    notes: satisfied
      ? `Contract ${input.contractRef || input.invoiceNumber} with ${input.customerName} identified.`
      : 'Contract identification requires an issued (non-draft) invoice with a customer and a positive subtotal.',
  };
}

function step2Obligations(input: Ifrs15ContractInput): { result: Ifrs15StepResult; obligation: string } {
  const count = (input.items || []).length;
  const obligation =
    input.performanceObligation?.toString() ||
    (count === 1
      ? input.items[0].description
      : count > 1
        ? `${count} distinct goods/services`
        : 'Unspecified');
  return {
    result: {
      satisfied: count > 0 && !!obligation,
      notes:
        count > 0
          ? `Identified "${obligation}" from ${count} line item(s).`
          : 'No performance obligations — invoice has no line items.',
    },
    obligation,
  };
}

function step3TransactionPrice(input: Ifrs15ContractInput): {
  result: Ifrs15StepResult;
  price: number;
  variable: number;
} {
  // Transaction price = consideration excluding VAT (IFRS 15.47).
  const price =
    Number(input.subtotal) - Number(input.discountAmount || 0);
  const declared = Number(input.variableConsideration || 0);
  // Variable consideration is constrained to amounts "highly probable"
  // not to reverse — cap at 10% of the price as the prudence proxy.
  const cap = price * 0.1;
  const variable = Math.min(declared, cap);
  const satisfied = price > 0 && Number.isFinite(price);
  return {
    result: {
      satisfied,
      notes: satisfied
        ? `Transaction price ETB ${price.toFixed(2)} (ex VAT, net of discount).${
            declared > 0
              ? ` Variable consideration constrained to ETB ${variable.toFixed(2)} (declared ${declared.toFixed(2)}).`
              : ''
          }`
        : 'Transaction price must be positive (subtotal net of discounts, excluding VAT).',
    },
    price,
    variable,
  };
}

function step4Allocation(
  input: Ifrs15ContractInput,
  price: number,
): { result: Ifrs15StepResult; allocation: Ifrs15Analysis['allocation'] } {
  const items = input.items || [];
  const totalAmount = items.reduce((s, i) => s + Math.abs(Number(i.amount) || 0), 0);
  const allocation: Ifrs15Analysis['allocation'] = totalAmount > 0
    ? items.map((i) => ({
        obligation: i.description,
        amount: Math.round(((Math.abs(Number(i.amount) || 0) / totalAmount) * price) * 100) / 100,
        proportion: Math.round(((Math.abs(Number(i.amount) || 0) / totalAmount) * 10000)) / 10000,
      }))
    : [{ obligation: 'Unspecified', amount: price, proportion: 1 }];
  return {
    result: {
      satisfied: totalAmount > 0,
      notes:
        totalAmount > 0
          ? `Transaction price allocated across ${allocation.length} obligation(s) on a relative standalone-selling-price basis.`
          : 'Cannot allocate — line item amounts are all zero.',
    },
    allocation,
  };
}

function step5Recognition(
  input: Ifrs15ContractInput,
): { result: Ifrs15StepResult; timing: Ifrs15RecognitionTiming } {
  const declared = String(input.recognitionTiming || '').toUpperCase();
  const timing: Ifrs15RecognitionTiming =
    declared === 'OVER_TIME'
      ? 'OVER_TIME'
      : declared === 'MIXED'
        ? 'MIXED'
        : 'POINT_IN_TIME';
  return {
    result: {
      satisfied: true,
      notes: `Revenue recognised ${timing === 'POINT_IN_TIME' ? 'at a point in time (transfer of control)' : 'over time (as obligations are satisfied)'} — timing: ${timing}.`,
    },
    timing,
  };
}

/**
 * Run the full 5-step IFRS 15 analysis for one invoice-backed contract.
 */
export function analyzeIfrs15Contract(input: Ifrs15ContractInput): Ifrs15Analysis {
  const s1 = step1Contract(input);
  const { result: s2, obligation } = step2Obligations(input);
  const { result: s3, price, variable } = step3TransactionPrice(input);
  const { result: s4, allocation } = step4Allocation(input, price);
  const { result: s5, timing } = step5Recognition(input);

  const steps = { step1: s1, step2: s2, step3: s3, step4: s4, step5: s5 };
  const issues: string[] = [];
  for (const [name, step] of Object.entries(steps)) {
    if (!step.satisfied) issues.push(`${name}: ${step.notes}`);
  }

  return {
    isCompliant: issues.length === 0,
    steps,
    performanceObligation: obligation,
    recognitionTiming: timing,
    transactionPrice: price,
    constrainedVariableConsideration: variable,
    warrantyProvision: Number(input.warrantyProvision || 0),
    allocation,
    issues,
    invoiceNumber: input.invoiceNumber,
  };
}

/**
 * Auto-apply IFRS 15 flags onto an invoice record.
 * Returns the update-able column values for the invoice table.
 */
export function autoApplyIfrs15Flags(
  input: Ifrs15ContractInput,
): Record<string, unknown> {
  const analysis = analyzeIfrs15Contract(input);
  return {
    ifrsContractRef: input.contractRef ?? null,
    ifrsPerformanceObligation: analysis.performanceObligation,
    ifrsRecognitionTiming: analysis.recognitionTiming,
    ifrsVariableConsideration: analysis.constrainedVariableConsideration,
    ifrsHasWarranty: !!input.hasWarranty,
    ifrsWarrantyProvision: analysis.warrantyProvision,
  };
}
