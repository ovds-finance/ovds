import { z } from 'zod';

const money = z.string().regex(/^\d+(\.\d{1,6})?$/, 'Expected a non-negative decimal string.');

export const DocumentItemDtoSchema = z.object({
  itemId: z.string().uuid().optional(),
  accountId: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().optional(),
  quantity: money,
  unitPrice: money,
  discount: money.default('0'),
  taxRateIds: z.array(z.string().uuid()).default([]),
});

export const CreateDocumentDtoSchema = z.object({
  type: z.enum(['INVOICE', 'BILL']),
  contactId: z.string().uuid(),
  documentNumber: z.string().min(1),
  issueDate: z.string().datetime(),
  dueDate: z.string().datetime(),
  currencyCode: z.string().length(3).default('ETB'),
  currencyRate: money.default('1'),
  items: z.array(DocumentItemDtoSchema).min(1),
  notes: z.string().optional(),
});

export const RecordPaymentDtoSchema = z.object({
  bankAccountId: z.string().uuid(),
  amount: money,
  paidAt: z.string().datetime(),
  reference: z.string().optional(),
});

export const CreateTransferDtoSchema = z.object({
  fromBankAccountId: z.string().uuid(),
  toBankAccountId: z.string().uuid(),
  amount: money,
  exchangeRate: money.optional(),
  destinationAmount: money.optional(),
  destinationExchangeRate: money.optional(),
  transferredAt: z.string().datetime(),
  reference: z.string().optional(),
  description: z.string().optional(),
});

export const VoidDocumentDtoSchema = z.object({
  reason: z.string().min(1).default('Voided by user'),
});

export const SendDocumentEmailDtoSchema = z.object({
  to: z.string().email().optional(),
});

export type RecordPaymentDto = z.infer<typeof RecordPaymentDtoSchema>;
export type CreateTransferDto = z.infer<typeof CreateTransferDtoSchema>;
