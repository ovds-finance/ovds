/**
 * @ovds/contracts — Accounting Declaration Schemas
 *
 * Zod schemas for online accounting declaration filing:
 *   - AccountingDeclaration (emis)
 *   - AccountingDeclarationLine (statement lines)
 *   - AccountingDeclarationAuditLog (immutable audit trail)
 *   - AccountingDeclarationReconciliation (VAT/PAYE/Customs cross-check)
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
    get AccountingDeclarationLineSchema () {
        return AccountingDeclarationLineSchema;
    },
    get AccountingDeclarationReconciliationSchema () {
        return AccountingDeclarationReconciliationSchema;
    },
    get AccountingDeclarationSchema () {
        return AccountingDeclarationSchema;
    },
    get AccountingDeclarationStatusSchema () {
        return AccountingDeclarationStatusSchema;
    },
    get AccountingDeclarationTypeSchema () {
        return AccountingDeclarationTypeSchema;
    },
    get AcknowledgeAccountingDeclarationSchema () {
        return AcknowledgeAccountingDeclarationSchema;
    },
    get AmendAccountingDeclarationSchema () {
        return AmendAccountingDeclarationSchema;
    },
    get CreateAccountingDeclarationSchema () {
        return CreateAccountingDeclarationSchema;
    },
    get SubmitAccountingDeclarationSchema () {
        return SubmitAccountingDeclarationSchema;
    },
    get ValidateAccountingDeclarationSchema () {
        return ValidateAccountingDeclarationSchema;
    }
});
const _zod = require("zod");
const AccountingDeclarationTypeSchema = _zod.z.enum([
    'MONTHLY',
    'QUARTERLY',
    'ANNUAL'
]);
const AccountingDeclarationStatusSchema = _zod.z.enum([
    'DRAFT',
    'VALIDATED',
    'SUBMITTED',
    'ACCEPTED',
    'REJECTED',
    'AMENDED'
]);
const AccountingDeclarationLineSchema = _zod.z.object({
    id: _zod.z.string().optional(),
    declarationId: _zod.z.string().optional(),
    statementType: _zod.z.string().max(30),
    lineNumber: _zod.z.number().int(),
    accountCode: _zod.z.string().max(50).nullable().optional(),
    accountName: _zod.z.string().max(200),
    accountType: _zod.z.string().max(20).nullable().optional(),
    debitAmount: _zod.z.number().nonnegative().default(0),
    creditAmount: _zod.z.number().nonnegative().default(0),
    balance: _zod.z.number().default(0),
    note: _zod.z.string().max(1000).nullable().optional(),
    isAdjusted: _zod.z.boolean().default(false),
    adjustmentReason: _zod.z.string().max(1000).nullable().optional()
});
const AccountingDeclarationSchema = _zod.z.object({
    id: _zod.z.string(),
    companyId: _zod.z.string(),
    period: _zod.z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Expected YYYY-MM'),
    type: AccountingDeclarationTypeSchema,
    status: AccountingDeclarationStatusSchema,
    version: _zod.z.number().int().default(1),
    trialBalanceJson: _zod.z.string(),
    balanceSheetJson: _zod.z.string(),
    profitLossJson: _zod.z.string(),
    cashFlowJson: _zod.z.string().nullable().optional(),
    notesJson: _zod.z.string().nullable().optional(),
    totalAssets: _zod.z.number().default(0),
    totalLiabilities: _zod.z.number().default(0),
    totalEquity: _zod.z.number().default(0),
    totalRevenue: _zod.z.number().default(0),
    totalExpenses: _zod.z.number().default(0),
    netProfit: _zod.z.number().default(0),
    isBalanced: _zod.z.boolean().default(false),
    vatReconciliationJson: _zod.z.string().nullable().optional(),
    vatDeclarationId: _zod.z.string().nullable().optional(),
    payeReconciliationJson: _zod.z.string().nullable().optional(),
    payeDeclarationId: _zod.z.string().nullable().optional(),
    customsReconciliationJson: _zod.z.string().nullable().optional(),
    assessmentNumber: _zod.z.string().max(50).nullable().optional(),
    submittedAt: _zod.z.coerce.date().nullable().optional(),
    submittedBy: _zod.z.string().nullable().optional(),
    acknowledgedAt: _zod.z.coerce.date().nullable().optional(),
    acknowledgedBy: _zod.z.string().nullable().optional(),
    rejectionReason: _zod.z.string().nullable().optional(),
    createdAt: _zod.z.coerce.date(),
    updatedAt: _zod.z.coerce.date(),
    createdBy: _zod.z.string().nullable().optional(),
    lineItems: _zod.z.array(AccountingDeclarationLineSchema).optional(),
    auditLogs: _zod.z.array(_zod.z.object({
        id: _zod.z.string().optional(),
        userId: _zod.z.string().nullable().optional(),
        action: _zod.z.string().max(50),
        previousPayload: _zod.z.string().nullable().optional(),
        currentPayload: _zod.z.string().nullable().optional(),
        digitalSignature: _zod.z.string().max(64).nullable().optional(),
        ipAddress: _zod.z.string().max(45).nullable().optional(),
        userAgent: _zod.z.string().nullable().optional(),
        createdAt: _zod.z.coerce.date()
    })).optional()
});
const CreateAccountingDeclarationSchema = _zod.z.object({
    period: _zod.z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Expected YYYY-MM'),
    type: AccountingDeclarationTypeSchema,
    companyId: _zod.z.string().optional(),
    trialBalanceLines: _zod.z.array(AccountingDeclarationLineSchema),
    balanceSheetLines: _zod.z.array(AccountingDeclarationLineSchema),
    profitLossLines: _zod.z.array(AccountingDeclarationLineSchema),
    cashFlowLines: _zod.z.array(AccountingDeclarationLineSchema).optional(),
    notes: _zod.z.string().max(5000).optional()
});
const ValidateAccountingDeclarationSchema = _zod.z.object({
    id: _zod.z.string(),
    remarks: _zod.z.string().max(1000).optional()
});
const SubmitAccountingDeclarationSchema = _zod.z.object({
    id: _zod.z.string(),
    certificationNote: _zod.z.string().max(1000).optional()
});
const AmendAccountingDeclarationSchema = _zod.z.object({
    id: _zod.z.string(),
    amendmentReason: _zod.z.string().max(1000),
    updatedLines: _zod.z.array(AccountingDeclarationLineSchema)
});
const AcknowledgeAccountingDeclarationSchema = _zod.z.object({
    id: _zod.z.string(),
    acknowledgementNote: _zod.z.string().max(1000).optional()
});
const AccountingDeclarationReconciliationSchema = _zod.z.object({
    declarationId: _zod.z.string(),
    period: _zod.z.string(),
    vatPayable: _zod.z.number().optional(),
    vatDeclared: _zod.z.number().optional(),
    vatDifference: _zod.z.number().optional(),
    payePayable: _zod.z.number().optional(),
    payeDeclared: _zod.z.number().optional(),
    payeDifference: _zod.z.number().optional(),
    customsDuty: _zod.z.number().optional(),
    isBalanced: _zod.z.boolean()
});
