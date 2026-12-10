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
        step1: Ifrs15StepResult;
        step2: Ifrs15StepResult;
        step3: Ifrs15StepResult;
        step4: Ifrs15StepResult;
        step5: Ifrs15StepResult;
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
    allocation: Array<{
        obligation: string;
        amount: number;
        proportion: number;
    }>;
    /** Human-readable issues found during analysis. */
    issues: string[];
    invoiceNumber: string;
}
/**
 * Run the full 5-step IFRS 15 analysis for one invoice-backed contract.
 */
export declare function analyzeIfrs15Contract(input: Ifrs15ContractInput): Ifrs15Analysis;
/**
 * Auto-apply IFRS 15 flags onto an invoice record.
 * Returns the update-able column values for the invoice table.
 */
export declare function autoApplyIfrs15Flags(input: Ifrs15ContractInput): Record<string, unknown>;
