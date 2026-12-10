import { z } from 'zod';

/**
 * @ovds/contracts/schemas — VAT filing (MoR submission) schemas.
 *
 * Request/response contracts for the VAT declaration filing service
 * (apps/backend/src/ovds/vat/vat-filing.service.ts).
 */

// ── Requests ──────────────────────────────────────────────────────────────────

export const VatPeriodSummaryRequestSchema = z.object({
  countryCode: z.string().length(2),
  periodKey:   z.string().regex(/^\d{4}-\d{2}$/),
});
export type VatPeriodSummaryRequest = z.infer<typeof VatPeriodSummaryRequestSchema>;

/**
 * Full structured MoR declaration — business identity, itemised tax lines
 * and cross-totals. Parsed by the controller before the filing service
 * persists it (serialised into returnDraftJson).
 */
export const VatDeclarationSubmitSchema = z.object({
  tenantId:    z.string().min(1),
  countryCode: z.string().length(2),

  period: z.object({
    periodKey: z.string().regex(/^\d{4}-\d{2}$/),
    label:     z.string().optional(),
    frequency: z.enum(['MONTHLY', 'QUARTERLY', 'ANNUAL']).default('MONTHLY'),
    startDate: z.string().optional(),
    endDate:   z.string().optional(),
    dueDate:   z.string().nullable().optional(),
    isOpen:    z.boolean().optional(),
  }),

  businessIdentity: z.record(z.string(), z.unknown()).default({}),

  taxLines: z
    .array(
      z.object({
        id:          z.string().optional(),
        lineType:    z.string(),
        description: z.string().optional(),
        taxCode:     z.string().optional(),
        rate:        z.number().optional(),
        amount:      z.number(),
      }).passthrough(),
    )
    .default([]),

  crossTotals: z.object({
    currency:             z.string().default('ETB'),
    totalTaxableSales:   z.number().default(0),
    totalOutputVat:      z.number().default(0),
    totalTaxablePurchases: z.number().default(0),
    totalInputVat:       z.number().default(0),
    netVatPayable:       z.number().default(0),
    vatRefundClaimed:    z.number().default(0),
    inputTransactionCount:  z.number().default(0),
    outputTransactionCount: z.number().default(0),
    complianceIssues:    z.array(z.unknown()).default([]),
    integrityHash:       z.string().optional(),
  }).passthrough(),

  notes: z.string().nullable().optional(),
  channel: z.enum(['PORTAL_UPLOAD', 'API', 'BULK', 'MIGRATION']).optional(),
  acknowledgement: z
    .object({
      ackNumber:     z.string().optional(),
      ackReceivedAt: z.string().optional(),
      ackPayload:    z.string().optional(),
    })
    .optional(),
});
export type VatDeclarationSubmit = {
  tenantId: string;
  countryCode: string;
  period: {
    periodKey: string;
    label?: string;
    frequency: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
    startDate?: string;
    endDate?: string;
    dueDate?: string | null;
    isOpen?: boolean;
  };
  businessIdentity: Record<string, unknown>;
  taxLines: Array<{
    id?: string;
    lineType: string;
    description?: string;
    taxCode?: string;
    rate?: number;
    amount: number;
    [key: string]: unknown;
  }>;
  crossTotals: {
    currency: string;
    totalTaxableSales: number;
    totalOutputVat: number;
    totalTaxablePurchases: number;
    totalInputVat: number;
    netVatPayable: number;
    vatRefundClaimed: number;
    inputTransactionCount: number;
    outputTransactionCount: number;
    complianceIssues: unknown[];
    integrityHash?: string;
    [key: string]: unknown;
  };
  notes?: string | null;
  channel?: 'PORTAL_UPLOAD' | 'API' | 'BULK' | 'MIGRATION';
  acknowledgement?: {
    ackNumber?: string;
    ackReceivedAt?: string;
    ackPayload?: string;
  };
};

// ── Filing events ─────────────────────────────────────────────────────────────

export const FilingEventSchema = z.object({
  id:         z.string(),
  filingId:   z.string(),
  tenantId:   z.string(),
  eventType:  z.string(),
  fromStatus: z.string().nullable().optional(),
  toStatus:   z.string(),
  actorId:    z.string().nullable().optional(),
  payload:    z.unknown().optional(),
  occurredAt: z.string(),
});
export type FilingEventRecord = z.infer<typeof FilingEventSchema>;

// ── Structured filing record ──────────────────────────────────────────────────

export const VatFilingRecordResponseSchema = z.object({
  id:              z.string(),
  tenantId:        z.string(),
  countryCode:     z.string(),
  periodKey:       z.string(),
  status:          z.string(),
  currency:        z.string(),
  outputVat:       z.number(),
  inputVat:        z.number(),
  netVatPayable:   z.number(),
  returnDraft:     z.record(z.string(), z.unknown()).nullable().optional(),
  complianceResult: z.record(z.string(), z.unknown()).nullable().optional(),
  submittedAt:     z.string().nullable().optional(),
  submittedBy:     z.string().nullable().optional(),
  ackNumber:      z.string().nullable().optional(),
  ackReceivedAt:  z.string().nullable().optional(),
  dueDate:        z.string().nullable().optional(),
  amendmentOf:    z.string().nullable().optional(),
  notes:          z.string().nullable().optional(),
  createdAt:       z.string(),
  updatedAt:       z.string(),

  // Structured (parsed returnDraft) additions
  businessIdentity: z.record(z.string(), z.unknown()).default({}),
  period:           z.record(z.string(), z.unknown()).default({}),
  taxLines:         z.array(z.record(z.string(), z.unknown())).default([]),
  crossTotals:      z.record(z.string(), z.unknown()).default({}),
  events:           z.array(FilingEventSchema).default([]),
  ackStatus:        z.string().nullable().default(null),
});
export type VatFilingRecordResponse = {
  id: string;
  tenantId: string;
  countryCode: string;
  periodKey: string;
  status: string;
  currency: string;
  outputVat: number;
  inputVat: number;
  netVatPayable: number;
  returnDraft?: Record<string, unknown> | null;
  complianceResult?: Record<string, unknown> | null;
  submittedAt?: string | null;
  submittedBy?: string | null;
  ackNumber?: string | null;
  ackReceivedAt?: string | null;
  dueDate?: string | null;
  amendmentOf?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  businessIdentity: Record<string, unknown>;
  period: Record<string, unknown>;
  taxLines: Array<Record<string, unknown>>;
  crossTotals: Record<string, unknown>;
  events: FilingEventRecord[];
  ackStatus: string | null;
};

// ── Period summary ────────────────────────────────────────────────────────────

export const VatPeriodSummaryResponseSchema = z.object({
  period: z.object({
    periodKey:  z.string(),
    label:      z.string(),
    frequency:  z.string(),
    startDate:  z.string(),
    endDate:    z.string(),
    dueDate:    z.string().nullable(),
    isOpen:     z.boolean(),
    countryCode: z.string(),
  }),
  countryCode:              z.string(),
  currency:                 z.string(),
  totalInputVat:             z.number(),
  totalOutputVat:            z.number(),
  netVatPayable:             z.number(),
  inputTransactionCount:     z.number(),
  outputTransactionCount:    z.number(),
  breakdown:                 z.array(z.record(z.string(), z.unknown())).default([]),
  complianceIssues:          z.array(z.unknown()).default([]),
  computedAt:                z.string(),
});
export type VatPeriodSummaryResponse = {
  period: {
    periodKey: string;
    label: string;
    frequency: string;
    startDate: string;
    endDate: string;
    dueDate: string | null;
    isOpen: boolean;
    countryCode: string;
  };
  countryCode: string;
  currency: string;
  totalInputVat: number;
  totalOutputVat: number;
  netVatPayable: number;
  inputTransactionCount: number;
  outputTransactionCount: number;
  breakdown: Array<Record<string, unknown>>;
  complianceIssues: unknown[];
  computedAt: string;
};
