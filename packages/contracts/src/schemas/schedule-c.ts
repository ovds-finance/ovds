/**
 * @ovds/contracts/schemas/schedule-c — Zod schemas for Schedule C
 * Business Income Tax Declaration (all 6 variants).
 *
 * Single source of truth consumed by both NestJS (validates) and React (forms).
 */

import { z } from 'zod';

export const ScheduleCSectorSchema = z.enum([
  'GENERAL_COMMERCIAL',
  'BANK',
  'INSURANCE',
]);
export type ScheduleCSector = z.infer<typeof ScheduleCSectorSchema>;

export const ScheduleCFormTypeSchema = z.enum([
  'SECTOR_BASED',
  'CONSOLIDATED',
]);
export type ScheduleCFormType = z.infer<typeof ScheduleCFormTypeSchema>;

export const ScheduleCTaxpayerInfoSchema = z.object({
  taxpayerName:       z.string().min(1, 'Taxpayer name is required'),
  region:             z.string(),
  zone:               z.string(),
  woreda:             z.string(),
  kebele:             z.string(),
  houseNumber:        z.string(),
  tin:                z.string().min(1, 'TIN is required'),
  taxAccountNumber:   z.string(),
  taxCenter:          z.string(),
  telephone:          z.string(),
  email:              z.string().email().optional().or(z.literal('')),
  fax:                z.string().optional(),
  year:               z.string().min(1, 'Year is required'),
  documentNumber:     z.string().optional(),
  pageOf:             z.string().optional(),
});
export type ScheduleCTaxpayerInfo = z.infer<typeof ScheduleCTaxpayerInfoSchema>;

export const ScheduleCLineValueSchema = z.object({
  masterLine:   z.number().int().positive(),
  valueCents:   z.number().int(),
  formLine:     z.number().int().positive(),
  description:  z.string(),
  computed:     z.boolean().default(false),
  sector:       ScheduleCSectorSchema,
});
export type ScheduleCLineValue = z.infer<typeof ScheduleCLineValueSchema>;

export const ScheduleCDeclarationSchema = z.object({
  id:             z.string().optional(),
  companyId:      z.string(),
  sector:         ScheduleCSectorSchema,
  formType:       ScheduleCFormTypeSchema,
  year:           z.number().int().positive(),
  taxpayerInfo:   ScheduleCTaxpayerInfoSchema,
  lines:          z.record(
    z.string(),
    ScheduleCLineValueSchema,
  ),
  status:         z.enum(['DRAFT', 'FILED', 'PAID', 'EXEMPT']),
  ercaReference:  z.string().optional(),
  filedAt:        z.string().optional(),
  createdAt:      z.string().optional(),
  updatedAt:      z.string().optional(),
});
export type ScheduleCDeclaration = z.infer<typeof ScheduleCDeclarationSchema>;

export const SubmitScheduleCDeclarationSchema = z.object({
  declaration: ScheduleCDeclarationSchema,
});
export type SubmitScheduleCDeclarationDto = z.infer<
  typeof SubmitScheduleCDeclarationSchema
>;

export const ScheduleCComputationSchema = z.object({
  sector:                         ScheduleCSectorSchema,
  formType:                       ScheduleCFormTypeSchema,
  year:                           z.number().int(),
  totalIncomeCents:               z.number().int(),
  totalExpensesCents:             z.number().int(),
  netProfitLossCents:             z.number().int(),
  taxableIncomeCents:             z.number().int(),
  bitAtStandardRateCents:         z.number().int(),
  matAmountCents:                 z.number().int(),
  businessProfitTaxPayableCents:  z.number().int(),
  totalTaxInclForeignCents:       z.number().int(),
  totalCreditsCents:              z.number().int(),
  netTaxDueCents:                 z.number().int(),
  netTaxDueCentsRounded:          z.number().int(),
  totalRefundCents:               z.number().int(),
  errors:                         z.array(z.string()),
});
export type ScheduleCComputationDto = z.infer<typeof ScheduleCComputationSchema>;
