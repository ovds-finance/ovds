import { BadRequestException, Injectable } from '@nestjs/common';

import { DomainEventTypeValue, Scope, buildOutboxEvent } from '../events/domain-events';
import { Decimal } from '../math/tax-engine';

export interface JournalLineInput {
  accountId: string;
  debit: string;
  credit: string;
  description?: string;
}

export interface PostJournalInput {
  date: Date;
  description: string;
  reference?: string;
  documentId?: string;
  transactionId?: string;
  fiscalPeriodId?: string;
  idempotencyKey?: string;
  eventType?: DomainEventTypeValue;
  lines: JournalLineInput[];
}

// Structural transaction port: a real Prisma transaction client satisfies this
// shape (method bivariance), and tests supply a recording fake. The balance
// assertion below is the real logic under test — persistence is the seam.
export interface LedgerTxPort {
  journalEntry: {
    create(args: {
      data: {
        tenantId: string;
        organizationUnitId: string;
        date: Date;
        description: string;
        reference?: string;
        documentId?: string;
        transactionId?: string;
        fiscalPeriodId?: string;
        idempotencyKey?: string;
        lines: { create: Record<string, string>[] };
      };
    }): Promise<{ id: string }>;
  };
  fiscalPeriod?: {
    findFirst(args: { where: Record<string, unknown> }): Promise<{ id: string; isClosed: boolean } | null>;
  };
  outboxEvent?: {
    create(args: { data: Record<string, unknown> }): Promise<unknown>;
  };
}

@Injectable()
export class LedgerService {
  async postEntry(tx: LedgerTxPort, scope: Scope, input: PostJournalInput): Promise<{ id: string }> {
    if (!input.lines || input.lines.length < 2) {
      throw new BadRequestException('A journal entry requires at least two ledger lines.');
    }

    if (input.fiscalPeriodId && tx.fiscalPeriod) {
      const period = await tx.fiscalPeriod.findFirst({
        where: { id: input.fiscalPeriodId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId },
      });
      if (period?.isClosed) {
        throw new BadRequestException('Cannot post into a closed fiscal period.');
      }
    }

    let totalDebit = new Decimal(0);
    let totalCredit = new Decimal(0);

    const formattedLines = input.lines.map((line) => {
      const debit = new Decimal(line.debit || 0).toDecimalPlaces(4);
      const credit = new Decimal(line.credit || 0).toDecimalPlaces(4);

      if (debit.lt(0) || credit.lt(0)) {
        throw new BadRequestException('Debit and credit amounts cannot be negative.');
      }
      if (debit.gt(0) && credit.gt(0)) {
        throw new BadRequestException('A single ledger line cannot have both debit and credit.');
      }

      totalDebit = totalDebit.add(debit);
      totalCredit = totalCredit.add(credit);

      return {
        tenantId: scope.tenantId,
        organizationUnitId: scope.organizationUnitId,
        accountId: line.accountId,
        debit: debit.toFixed(4),
        credit: credit.toFixed(4),
        description: line.description ?? '',
      };
    });

    if (!totalDebit.equals(totalCredit)) {
      throw new BadRequestException(
        `Unbalanced Journal Entry: Debits (${totalDebit.toFixed(4)}) != Credits (${totalCredit.toFixed(4)})`,
      );
    }
    if (totalDebit.equals(0)) {
      throw new BadRequestException('Journal entry total cannot be zero.');
    }

    const entry = await tx.journalEntry.create({
      data: {
        tenantId: scope.tenantId,
        organizationUnitId: scope.organizationUnitId,
        date: input.date,
        description: input.description,
        reference: input.reference,
        documentId: input.documentId,
        transactionId: input.transactionId,
        fiscalPeriodId: input.fiscalPeriodId,
        idempotencyKey: input.idempotencyKey,
        lines: { create: formattedLines },
      },
    });

    if (tx.outboxEvent && input.eventType) {
      await tx.outboxEvent.create({
        data: buildOutboxEvent(scope, input.eventType, 'JournalEntry', entry.id, {
          journalEntryId: entry.id,
          documentId: input.documentId ?? null,
          transactionId: input.transactionId ?? null,
          totalDebit: totalDebit.toFixed(4),
          totalCredit: totalCredit.toFixed(4),
        }),
      });
    }

    return entry;
  }
}
