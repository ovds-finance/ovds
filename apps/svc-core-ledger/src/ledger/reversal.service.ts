import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { DomainEventType, Scope } from '../events/domain-events';
import { Decimal } from '../math/tax-engine';

import { LedgerService, LedgerTxPort } from './ledger.service';

export interface ReversalTxPort extends LedgerTxPort {
  journalEntry: LedgerTxPort['journalEntry'] & {
    findFirst(args: {
      where: Record<string, unknown>;
      include?: unknown;
    }): Promise<{
      id: string;
      description: string;
      reference: string | null;
      documentId: string | null;
      transactionId: string | null;
      isReversal: boolean;
      lines: { accountId: string; debit: unknown; credit: unknown; description: string | null }[];
    } | null>;
    update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<{ id: string }>;
  };
  document: {
    findFirst(args: { where: Record<string, unknown>; include?: unknown }): Promise<{
      id: string;
      status: string;
      amountPaid: unknown;
      journalEntries: { id: string; isReversal: boolean; transactionId: string | null }[];
    } | null>;
    update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<unknown>;
  };
}

// Immutable-ledger correction path (SKILL.md §4): posted entries are never
// edited or deleted. Reversal creates a mirror entry with debits/credits swapped.
@Injectable()
export class ReversalService {
  constructor(private readonly ledger: LedgerService) {}

  async reverseJournalEntry(
    tx: ReversalTxPort,
    scope: Scope,
    journalEntryId: string,
    reversalDate: Date,
    reason: string,
  ) {
    const original = await tx.journalEntry.findFirst({
      where: { id: journalEntryId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId },
      include: { lines: true },
    });

    if (!original) {
      throw new NotFoundException('Original journal entry not found.');
    }
    if (original.isReversal) {
      throw new BadRequestException('Cannot reverse a reversal entry.');
    }
    const alreadyReversed = await tx.journalEntry.findFirst({
      where: { tenantId: scope.tenantId, reversedId: original.id },
    });
    if (alreadyReversed) {
      throw new BadRequestException('This journal entry has already been reversed.');
    }

    const reversedLines = original.lines.map((line) => ({
      accountId: line.accountId,
      debit: String(line.credit),
      credit: String(line.debit),
      description: `Reversal: ${line.description || original.description}`,
    }));

    const reversalEntry = await this.ledger.postEntry(tx, scope, {
      date: reversalDate,
      description: `VOID (${reason}): ${original.description}`,
      reference: original.reference ? `REV-${original.reference}` : undefined,
      documentId: original.documentId || undefined,
      transactionId: original.transactionId || undefined,
      eventType: DomainEventType.JournalReversed,
      lines: reversedLines,
    });

    return tx.journalEntry.update({
      where: { id: reversalEntry.id },
      data: { isReversal: true, reversedId: original.id },
    });
  }

  async cancelInvoice(tx: ReversalTxPort, scope: Scope, documentId: string, reason: string) {
    const doc = await tx.document.findFirst({
      where: { id: documentId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, type: 'INVOICE' },
      include: { journalEntries: true },
    });

    if (!doc) {
      throw new NotFoundException('Invoice not found.');
    }
    if (doc.status === 'DRAFT') {
      return tx.document.update({ where: { id: doc.id }, data: { status: 'CANCELLED' } });
    }
    if (doc.status === 'CANCELLED') {
      throw new BadRequestException('Invoice is already cancelled.');
    }
    if (new Decimal(String(doc.amountPaid)).gt(0)) {
      throw new BadRequestException('Cannot cancel an invoice with recorded payments. Reverse the payments first.');
    }

    const postingEntry = doc.journalEntries.find((je) => !je.isReversal && !je.transactionId);
    if (postingEntry) {
      await this.reverseJournalEntry(tx, scope, postingEntry.id, new Date(), reason);
    }

    return tx.document.update({ where: { id: doc.id }, data: { status: 'CANCELLED' } });
  }
}
