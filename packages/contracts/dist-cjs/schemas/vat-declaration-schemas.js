/**
 * @file vat-declaration-schemas.ts
 * @package @ovds/contracts
 *
 * Structured JSON API payload schemas for submitting VAT declarations to
 * the Ethiopian Ministry of Revenue (MoR) and for retrieving calculation
 * responses.
 *
 * Design follows HMRC MTD VAT API patterns where applicable, adapted for
 * the Ethiopian VAT Proclamation No. 1395/2025 and ERCA reporting
 * requirements. All schemas are Zod-validated and are the single source
 * of truth for both the NestJS backend handler and the React client.
 *
 * Key principles:
 *  — Business identity is isolated from transaction lines and cross-totals.
 *  — Tax lines are itemised per box-code (A1–D2) with explicit rate types.
 *  — Cross-totals are recomputed server-side; client-supplied totals are
 *    re-verified and must match within ±0.01 (rounding tolerance).
 */ "use strict";
Object.defineProperty(exports, "__esModule", {
    value: true
});
function _export(target, all) {
    for(var name in all)Object.defineProperty(target, name, {
        enumerable: true,
        get: Object.getOwnPropertyDescriptor(all, name).get
    });
}
_export(exports, {
    get BusinessIdentitySchema () {
        return BusinessIdentitySchema;
    },
    get CrossTotalsSchema () {
        return CrossTotalsSchema;
    },
    get PeriodSummarySchema () {
        return PeriodSummarySchema;
    },
    get TaxLineItemSchema () {
        return TaxLineItemSchema;
    },
    get VatCalculationLineResultSchema () {
        return VatCalculationLineResultSchema;
    },
    get VatCalculationRequestSchema () {
        return VatCalculationRequestSchema;
    },
    get VatCalculationResponseSchema () {
        return VatCalculationResponseSchema;
    },
    get VatDeclarationResponseSchema () {
        return VatDeclarationResponseSchema;
    },
    get VatDeclarationSubmitSchema () {
        return VatDeclarationSubmitSchema;
    },
    get VatFilingListResponseSchema () {
        return VatFilingListResponseSchema;
    },
    get VatFilingRecordResponseSchema () {
        return VatFilingRecordResponseSchema;
    },
    get VatPeriodSchema () {
        return VatPeriodSchema;
    },
    get VatPeriodSummaryRequestSchema () {
        return VatPeriodSummaryRequestSchema;
    },
    get VatPeriodSummaryResponseSchema () {
        return VatPeriodSummaryResponseSchema;
    },
    get VatRateTypeEnum () {
        return VatRateTypeEnum;
    },
    get VatTaxRateSchema () {
        return VatTaxRateSchema;
    }
});
const _zod = require("zod");
const VatRateTypeEnum = _zod.z.enum([
    'STANDARD',
    'REDUCED',
    'ZERO_RATED',
    'EXEMPT',
    'SPECIAL'
]);
const BusinessIdentitySchema = _zod.z.object({
    /** Tax Identification Number (10-digit ERCA format) */ tin: _zod.z.string().regex(/^\d{10}$/, 'TIN must be exactly 10 digits'),
    /** Registered legal name of the business */ legalName: _zod.z.string().min(2).max(200),
    /** VAT registration number (if applicable) */ vatNumber: _zod.z.string().optional(),
    /** Business physical address */ address: _zod.z.object({
        region: _zod.z.string().min(1),
        city: _zod.z.string().min(1),
        subCity: _zod.z.string().optional(),
        woreda: _zod.z.string().optional(),
        kebele: _zod.z.string().optional(),
        houseNumber: _zod.z.string().optional(),
        country: _zod.z.string().length(2).default('ET')
    }),
    /** Primary contact */ contact: _zod.z.object({
        email: _zod.z.string().email().optional(),
        phone: _zod.z.string().min(5).max(20)
    }),
    /** SRM / EIM device serial (if physically registered) */ srmDeviceSerial: _zod.z.string().optional(),
    /** Tenant / company identifier in OVDS */ tenantId: _zod.z.string().uuid()
});
const VatTaxRateSchema = _zod.z.object({
    /** VAT rate type classification */ rateType: VatRateTypeEnum,
    /** Rate as a percentage number (e.g. 15 for 15%) */ rate: _zod.z.number().min(0).max(100),
    /** HS code or tax-category code this rate applies to */ hsCode: _zod.z.string().optional(),
    /** Effective date of this rate */ effectiveFrom: _zod.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    /** Null = still active */ effectiveTo: _zod.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()
});
const TaxLineItemSchema = _zod.z.object({
    /** Line number for ordering */ lineNumber: _zod.z.number().int().positive(),
    /** Description of the tax line, e.g. "Standard VAT @ 15%" */ description: _zod.z.string().min(1),
    /** VAT box code — maps to ERCA VAT-01 form boxes (A1–D2) */ boxCode: _zod.z.string().min(1),
    /** Category label */ category: _zod.z.enum([
        'OUTPUT_VAT',
        'INPUT_VAT',
        'ADJUSTMENT',
        'TOTAL',
        'NET',
        'REFUND',
        'EIMS_DATA'
    ]).describe('Output VAT | Input VAT | Adjustments | Totals | Net | Refund | EIMS data'),
    /** Rate type classification */ rateType: VatRateTypeEnum,
    /** Applied rate as percentage */ rate: _zod.z.number().min(0).max(100),
    /** Taxable base amount (excl. VAT) */ taxableAmount: _zod.z.number().nonnegative(),
    /** Calculated tax amount */ taxAmount: _zod.z.number().nonnegative(),
    /** Currency code */ currency: _zod.z.string().length(3).toUpperCase(),
    /** HS tariff code for the goods/services on this line */ hsCode: _zod.z.string().optional(),
    /** Reference to source invoice (EIMS IRN) */ sourceIrn: _zod.z.string().optional(),
    /** Number of transactions aggregated on this line */ transactionCount: _zod.z.number().int().nonnegative().optional(),
    /** Optional notes */ notes: _zod.z.string().max(500).optional()
});
const CrossTotalsSchema = _zod.z.object({
    /** Total taxable sales (excl. VAT) — Box A1 */ totalTaxableSales: _zod.z.number().nonnegative(),
    /** Total output VAT collected — Box A2 */ totalOutputVat: _zod.z.number().nonnegative(),
    /** Adjustments to output VAT — Box A3 */ outputVatAdjustments: _zod.z.number().default(0),
    /** Total output VAT after adjustments — Box A4 */ totalOutputVatAdjusted: _zod.z.number().nonnegative(),
    /** Total taxable purchases (excl. VAT) — Box B1 */ totalTaxablePurchases: _zod.z.number().nonnegative(),
    /** Total input VAT paid — Box B2 */ totalInputVat: _zod.z.number().nonnegative(),
    /** Input VAT withheld by WHT agent — Box B3 */ inputVatWithheld: _zod.z.number().default(0),
    /** Adjustments to input VAT — Box B4 */ inputVatAdjustments: _zod.z.number().default(0),
    /** Total creditable input VAT — Box B5 */ totalCreditableInputVat: _zod.z.number().nonnegative(),
    /** Net VAT payable (positive) or refundable (negative) — Box C1 */ netVatPayable: _zod.z.number(),
    /** VAT refund claimed — Box C2 */ vatRefundClaimed: _zod.z.number().nonnegative().default(0),
    /** Number of EIMS invoices issued — Box D1 */ eimsInvoiceCount: _zod.z.number().int().nonnegative().default(0),
    /** Total EIMS-registered sales value — Box D2 */ eimsTotalSales: _zod.z.number().nonnegative().default(0),
    /** Currency code */ currency: _zod.z.string().length(3).toUpperCase(),
    /** Server-computed hash for integrity verification */ integrityHash: _zod.z.string().optional()
});
const VatPeriodSchema = _zod.z.object({
    /** Period key: YYYY-MM, YYYY-Qn, or YYYY */ periodKey: _zod.z.string().regex(/^(\d{4}-\d{2}|\d{4}-Q[1-4]|\d{4}-\d{2}-\d{2}|\d{4})$/),
    /** Human-readable period label, e.g. "July 2025" or "Q1 2025" */ label: _zod.z.string(),
    /** Filing frequency */ frequency: _zod.z.enum([
        'MONTHLY',
        'QUARTERLY',
        'SEMI_ANNUAL',
        'ANNUAL'
    ]),
    /** Period start date (YYYY-MM-DD) */ startDate: _zod.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    /** Period end date (YYYY-MM-DD) */ endDate: _zod.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    /** Statutory submission deadline (YYYY-MM-DD), null if unknown */ dueDate: _zod.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    /** Whether this period is currently open for filing */ isOpen: _zod.z.boolean(),
    /** ISO 3166-1 alpha-2 country code */ countryCode: _zod.z.string().length(2).toUpperCase()
});
const VatDeclarationSubmitSchema = _zod.z.object({
    /** Business identity — isolated from transaction data */ businessIdentity: BusinessIdentitySchema,
    /** Filing period information */ period: VatPeriodSchema,
    /** Jurisdiction / country code */ countryCode: _zod.z.string().length(2).toUpperCase(),
    /** All tax lines — itemised, box-coded */ taxLines: _zod.z.array(TaxLineItemSchema).min(1),
    /** Server-recomputed cross-totals — must match within ±0.01 tolerance */ crossTotals: CrossTotalsSchema,
    /** Applicable tax rates for this period */ taxRates: _zod.z.array(VatTaxRateSchema).optional(),
    /** Submission channel */ channel: _zod.z.enum([
        'API_DIRECT',
        'PORTAL_UPLOAD',
        'EMAIL',
        'MANUAL'
    ]).default('PORTAL_UPLOAD'),
    /** Optional supporting documents (base64-encoded) */ attachments: _zod.z.array(_zod.z.object({
        fileName: _zod.z.string(),
        mimeType: _zod.z.string(),
        contentBase64: _zod.z.string()
    })).optional(),
    /** Optional notes for the filing */ notes: _zod.z.string().max(2000).optional(),
    /** Idempotency key — prevents duplicate submissions */ idempotencyKey: _zod.z.string().uuid()
});
const VatCalculationRequestSchema = _zod.z.object({
    countryCode: _zod.z.string().length(2).toUpperCase(),
    transactionDate: _zod.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    /** Base amount before VAT */ amount: _zod.z.number().nonnegative(),
    currency: _zod.z.string().length(3).toUpperCase().default('ETB'),
    /** Optional HS tariff code for rate look-up */ hsCode: _zod.z.string().max(20).optional(),
    /** Whether this is an export (zero-rated in most jurisdictions) */ isExport: _zod.z.boolean().optional(),
    /** Whether this is an import (reverse charge) */ isImport: _zod.z.boolean().optional(),
    /** Whether the counterparty is a registered VAT vendor */ isRegisteredCounterparty: _zod.z.boolean().optional(),
    /** Reverse-charge flag */ reverseCharge: _zod.z.boolean().optional(),
    /** Transaction type for TOT/WHT calculation */ transactionType: _zod.z.enum([
        'GOODS',
        'SERVICES',
        'RENT',
        'INTEREST',
        'DIVIDEND'
    ]).optional(),
    /** Optional metadata for jurisdiction-specific rules */ meta: _zod.z.record(_zod.z.string(), _zod.z.unknown()).optional()
});
const VatCalculationLineResultSchema = _zod.z.object({
    description: _zod.z.string(),
    rateType: VatRateTypeEnum,
    /** Rate as percentage */ rate: _zod.z.number(),
    /** Taxable amount */ taxableAmount: _zod.z.number(),
    /** Calculated VAT */ vatAmount: _zod.z.number()
});
const VatCalculationResponseSchema = _zod.z.object({
    /** Unique calculation reference */ calculationId: _zod.z.string().uuid(),
    /** Jurisdiction */ countryCode: _zod.z.string().length(2).toUpperCase(),
    /** Currency */ currency: _zod.z.string().length(3).toUpperCase(),
    /** Subtotal (pre-VAT) */ subtotal: _zod.z.number(),
    /** Total VAT */ totalVat: _zod.z.number(),
    /** Grand total (subtotal + VAT) */ grandTotal: _zod.z.number(),
    /** Effective combined VAT rate as percentage */ effectiveRate: _zod.z.number(),
    /** Itemised calculation lines */ lines: _zod.z.array(VatCalculationLineResultSchema),
    /** Reverse charge applied */ reverseChargeApplied: _zod.z.boolean(),
    /** Dominant rate-type bucket */ dominantRateType: VatRateTypeEnum,
    /** Timestamp of calculation */ calculatedAt: _zod.z.string().datetime(),
    /** Compliance warnings / alerts */ warnings: _zod.z.array(_zod.z.string()).optional(),
    /** Compliance issues from validation */ complianceIssues: _zod.z.array(_zod.z.object({
        code: _zod.z.string(),
        severity: _zod.z.enum([
            'ERROR',
            'WARNING',
            'INFO'
        ]),
        message: _zod.z.string(),
        field: _zod.z.string().optional(),
        regulationRef: _zod.z.string().optional()
    })).optional()
});
const VatFilingRecordResponseSchema = _zod.z.object({
    /** Filing UUID */ id: _zod.z.string().uuid(),
    /** Tenant / company identifier */ tenantId: _zod.z.string().uuid(),
    /** Business identity at time of filing */ businessIdentity: BusinessIdentitySchema,
    /** Filing period */ period: VatPeriodSchema,
    /** Jurisdiction */ countryCode: _zod.z.string().length(2).toUpperCase(),
    /** Current filing status */ status: _zod.z.enum([
        'DRAFT',
        'PENDING_REVIEW',
        'SUBMITTED',
        'ACCEPTED',
        'REJECTED',
        'AMENDED'
    ]),
    /** Currency */ currency: _zod.z.string().length(3).toUpperCase(),
    /** Itemised tax lines at time of filing */ taxLines: _zod.z.array(TaxLineItemSchema),
    /** Cross-totals at time of filing */ crossTotals: CrossTotalsSchema,
    /** Compliance validation result (if validated before submission) */ complianceResult: _zod.z.object({
        passed: _zod.z.boolean(),
        issues: _zod.z.array(_zod.z.object({
            code: _zod.z.string(),
            severity: _zod.z.enum([
                'ERROR',
                'WARNING',
                'INFO'
            ]),
            message: _zod.z.string(),
            field: _zod.z.string().optional(),
            regulationRef: _zod.z.string().optional()
        })),
        ruleSetVersion: _zod.z.string(),
        checkedAt: _zod.z.string().datetime()
    }).optional(),
    /** Submission information */ submittedAt: _zod.z.string().datetime().optional(),
    submittedBy: _zod.z.string().optional(),
    /** external-auditor acknowledgement */ ackNumber: _zod.z.string().optional(),
    ackReceivedAt: _zod.z.string().datetime().optional(),
    ackStatus: _zod.z.enum([
        'ACCEPTED',
        'REJECTED'
    ]).optional(),
    rejectionReason: _zod.z.string().optional(),
    /** Amendment tracking */ amendmentOf: _zod.z.string().uuid().optional(),
    /** Notes */ notes: _zod.z.string().optional(),
    /** Audit trail events */ events: _zod.z.array(_zod.z.object({
        eventType: _zod.z.string(),
        fromStatus: _zod.z.string().nullable().optional(),
        toStatus: _zod.z.string(),
        actorId: _zod.z.string().optional(),
        occurredAt: _zod.z.string().datetime(),
        payload: _zod.z.record(_zod.z.string(), _zod.z.unknown()).optional()
    })),
    /** Timestamps */ createdAt: _zod.z.string().datetime(),
    updatedAt: _zod.z.string().datetime(),
    /** Idempotency key used for this filing */ idempotencyKey: _zod.z.string().uuid().optional()
});
const VatFilingListResponseSchema = _zod.z.object({
    data: _zod.z.array(_zod.z.object({
        id: _zod.z.string().uuid(),
        tenantId: _zod.z.string().uuid(),
        period: _zod.z.object({
            periodKey: _zod.z.string(),
            label: _zod.z.string(),
            frequency: _zod.z.string(),
            startDate: _zod.z.string(),
            endDate: _zod.z.string(),
            dueDate: _zod.z.string()
        }),
        countryCode: _zod.z.string().length(2),
        status: _zod.z.enum([
            'DRAFT',
            'PENDING_REVIEW',
            'SUBMITTED',
            'ACCEPTED',
            'REJECTED',
            'AMENDED'
        ]),
        currency: _zod.z.string().length(3),
        netVatPayable: _zod.z.number(),
        submittedAt: _zod.z.string().datetime().optional(),
        ackNumber: _zod.z.string().optional(),
        ackStatus: _zod.z.enum([
            'ACCEPTED',
            'REJECTED'
        ]).optional(),
        amendmentOf: _zod.z.string().uuid().optional(),
        createdAt: _zod.z.string().datetime(),
        updatedAt: _zod.z.string().datetime()
    })),
    total: _zod.z.number().int().nonnegative(),
    page: _zod.z.number().int().positive(),
    limit: _zod.z.number().int().positive(),
    totalPages: _zod.z.number().int().nonnegative()
});
const PeriodSummarySchema = VatPeriodSchema.extend({
    /** Whether a filing record already exists for this period */ filingExists: _zod.z.boolean().default(false),
    /** UUID of the existing filing record (if any) */ filingId: _zod.z.string().uuid().optional(),
    /** Current status of the existing filing (if any) */ filingStatus: _zod.z.enum([
        'DRAFT',
        'PENDING_REVIEW',
        'SUBMITTED',
        'ACCEPTED',
        'REJECTED',
        'AMENDED'
    ]).optional(),
    /** Net VAT payable for the existing filing (if any) */ filingNetVatPayable: _zod.z.number().optional(),
    /** Days until or since the due date */ daysToDue: _zod.z.number().optional(),
    /** Whether the period is overdue */ isOverdue: _zod.z.boolean().default(false)
});
const VatPeriodSummaryRequestSchema = _zod.z.object({
    countryCode: _zod.z.string().length(2).toUpperCase(),
    periodKey: _zod.z.string().min(4).max(10)
});
const VatPeriodSummaryResponseSchema = _zod.z.object({
    period: VatPeriodSchema,
    countryCode: _zod.z.string().length(2).toUpperCase(),
    currency: _zod.z.string().length(3).toUpperCase(),
    /** Aggregated input VAT from the ledger */ totalInputVat: _zod.z.number(),
    /** Aggregated output VAT from the ledger */ totalOutputVat: _zod.z.number(),
    /** Net VAT payable (output - input) */ netVatPayable: _zod.z.number(),
    /** Number of input VAT transactions */ inputTransactionCount: _zod.z.number().int().nonnegative(),
    /** Number of output VAT transactions */ outputTransactionCount: _zod.z.number().int().nonnegative(),
    /** Itemised by rate type */ breakdown: _zod.z.array(_zod.z.object({
        rateType: VatRateTypeEnum,
        rate: _zod.z.number(),
        inputVat: _zod.z.number(),
        outputVat: _zod.z.number(),
        transactionCount: _zod.z.number().int().nonnegative()
    })),
    /** Compliance issues found during aggregation */ complianceIssues: _zod.z.array(_zod.z.object({
        code: _zod.z.string(),
        severity: _zod.z.enum([
            'ERROR',
            'WARNING',
            'INFO'
        ]),
        message: _zod.z.string(),
        field: _zod.z.string().optional()
    })).optional(),
    /** Server timestamp */ computedAt: _zod.z.string().datetime()
});
const VatDeclarationResponseSchema = _zod.z.object({
    /** Unique filing reference */ filingId: _zod.z.string().uuid(),
    /** Idempotency key echoed back */ idempotencyKey: _zod.z.string().uuid(),
    /** Submission status */ status: _zod.z.enum([
        'DRAFT',
        'PENDING_REVIEW',
        'SUBMITTED',
        'ACCEPTED',
        'REJECTED'
    ]),
    /** Filing period */ period: VatPeriodSchema,
    /** Business identity reference (TIN + legal name) */ taxpayerRef: _zod.z.object({
        tin: _zod.z.string(),
        legalName: _zod.z.string()
    }),
    /** Cross-totals as computed by the server */ crossTotals: CrossTotalsSchema,
    /** Compliance result */ compliance: _zod.z.object({
        passed: _zod.z.boolean(),
        issues: _zod.z.array(_zod.z.object({
            code: _zod.z.string(),
            severity: _zod.z.enum([
                'ERROR',
                'WARNING',
                'INFO'
            ]),
            message: _zod.z.string(),
            field: _zod.z.string().optional(),
            regulationRef: _zod.z.string().optional()
        })),
        ruleSetVersion: _zod.z.string(),
        checkedAt: _zod.z.string().datetime()
    }),
    /** Submission channel */ channel: _zod.z.enum([
        'API_DIRECT',
        'PORTAL_UPLOAD',
        'EMAIL',
        'MANUAL'
    ]),
    /** Submission timestamp (null if saved as draft) */ submittedAt: _zod.z.string().datetime().nullable(),
    /** Server message */ message: _zod.z.string().optional()
});
