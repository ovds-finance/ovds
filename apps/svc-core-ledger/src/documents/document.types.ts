import { LedgerTxPort } from '../ledger/ledger.service';

export interface DocumentItemRow {
  name: string;
  accountId: string;
  lineTotal: unknown;
  taxAmount: unknown;
}

export interface DocumentRow {
  id: string;
  type: string;
  status: string;
  documentNumber: string;
  contactId: string;
  issueDate: Date;
  currencyCode: string;
  currencyRate: unknown;
  totalAmount: unknown;
  taxTotal: unknown;
  amountPaid: unknown;
  items: DocumentItemRow[];
}

export interface DocumentTxPort extends LedgerTxPort {
  document: {
    findFirst(args: { where: Record<string, unknown>; include?: unknown }): Promise<DocumentRow | null>;
    update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<unknown>;
  };
  account: {
    findFirstOrThrow(args: { where: Record<string, unknown> }): Promise<{ id: string }>;
  };
  bankAccount: {
    findFirstOrThrow(args: { where: Record<string, unknown> }): Promise<{ id: string; accountId: string }>;
  };
  transaction: {
    create(args: { data: Record<string, unknown> }): Promise<{ id: string }>;
  };
}

export interface RecordPaymentInput {
  bankAccountId: string;
  amount: string;
  paidAt: Date;
  reference?: string;
}
