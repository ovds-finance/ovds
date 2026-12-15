 import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { DomainEventType, Scope } from '../events/domain-events';
import { JournalLineInput, LedgerService, LedgerTxPort } from '../ledger/ledger.service';
import { Decimal, toBaseCurrency } from '../math/tax-engine';

export interface CreateTransferInput {
  fromBankAccountId: string;
  toBankAccountId: string;
  amount: string;
  exchangeRate?: string;
  // Cross-currency settlement: amount actually credited at destination + its rate.
  // When omitted both sides settle at `amount`/`exchangeRate` (legacy behavior).
  destinationAmount?: string;
  destinationExchangeRate?: string;
  transferredAt: Date;
  reference?: string;
  description?: string;
}

export interface BankingTxPort extends LedgerTxPort {
  bankAccount: {
    findFirst(args: { where: Record<string, unknown> }): Promise<{
      id: string;
      name: string;
      accountId: string;
      currencyCode: string;
      openingBalance: unknown;
    } | null>;
  };
  transaction: {
    create(args: { data: Record<string, unknown> }): Promise<{ id: string }>;
  };
  account: {
    findFirstOrThrow(args: { where: Record<string, unknown> }): Promise<{ id: string }>;
  };
  journalLine: {
    aggregate(args: { where: Record<string, unknown>; _sum: { debit: boolean; credit: boolean } }): Promise<{
      _sum: { debit: unknown; credit: unknown };
    }>;
  };
}

// Internal bank transfers: two linked Transaction rows (out of source, into
// destination) plus one balanced journal entry in base currency. When the two
// sides settle at different base-currency values, the difference posts to the
// FX_GAIN_LOSS system account so SUM(debits) === SUM(credits) always holds.
@Injectable()
export class BankingService {
  constructor(private readonly ledger: LedgerService) {}

  async createTransfer(tx: BankingTxPort, scope: Scope, input: CreateTransferInput) {
    if (input.fromBankAccountId === input.toBankAccountId) {
      throw new BadRequestException('Source and destination bank accounts must be different.');
    }
    const amount = new Decimal(input.amount);
    if (amount.lte(0)) {
      throw new BadRequestException('Transfer amount must be greater than zero.');
    }

    const where = (id: string) => ({ id, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId });
    const fromBank = await tx.bankAccount.findFirst({ where: where(input.fromBankAccountId) });
    const toBank = await tx.bankAccount.findFirst({ where: where(input.toBankAccountId) });
    if (!fromBank || !toBank) {
      throw new NotFoundException('One or both bank accounts were not found.');
    }

    const rate = input.exchangeRate || '1';
    const destinationAmount = input.destinationAmount ?? input.amount;
    const destinationRate = input.destinationExchangeRate ?? rate;
    if (new Decimal(destinationAmount).lte(0)) {
      throw new BadRequestException('Destination transfer amount must be greater than zero.');
    }
    const fromBase = new Decimal(toBaseCurrency(amount.toString(), rate));
    const toBase = new Decimal(toBaseCurrency(destinationAmount, destinationRate));
    const desc = input.description || `Transfer from ${fromBank.name} to ${toBank.name}`;

    const outTx = await tx.transaction.create({
      data: {
        tenantId: scope.tenantId,
        organizationUnitId: scope.organizationUnitId,
        type: 'TRANSFER',
        bankAccountId: fromBank.id,
        paidAt: input.transferredAt,
        amount: amount.negated().toFixed(4),
        currencyCode: fromBank.currencyCode,
        currencyRate: rate,
        reference: input.reference,
        description: desc,
      },
    });

    await tx.transaction.create({
      data: {
        tenantId: scope.tenantId,
        organizationUnitId: scope.organizationUnitId,
        type: 'TRANSFER',
        bankAccountId: toBank.id,
        paidAt: input.transferredAt,
        amount: new Decimal(destinationAmount).toFixed(4),
        currencyCode: toBank.currencyCode,
        currencyRate: destinationRate,
        reference: input.reference,
        description: desc,
      },
    });

    const lines: JournalLineInput[] = [
      { accountId: toBank.accountId, debit: toBase.toFixed(4), credit: '0', description: `Transfer in: ${toBank.name}` },
      { accountId: fromBank.accountId, debit: '0', credit: fromBase.toFixed(4), description: `Transfer out: ${fromBank.name}` },
    ];

    const fxDiff = toBase.sub(fromBase);
    if (!fxDiff.equals(0)) {
      const fxAccount = await tx.account.findFirstOrThrow({
        where: { tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, systemCode: 'FX_GAIN_LOSS' },
      });
      const absDiff = fxDiff.abs().toFixed(4);
      // Destination worth more in base than source gave up = gain (credit FX);
      // worth less = loss (debit FX). Either way the entry balances exactly.
      lines.push(
        fxDiff.gt(0)
          ? { accountId: fxAccount.id, debit: '0', credit: absDiff, description: 'FX gain on transfer' }
          : { accountId: fxAccount.id, debit: absDiff, credit: '0', description: 'FX loss on transfer' },
      );
    }

    return this.ledger.postEntry(tx, scope, {
      date: input.transferredAt,
      description: desc,
      reference: input.reference,
      transactionId: outTx.id,
      eventType: DomainEventType.TransferPosted,
      lines,
    });
  }

  async getBankAccountBalance(tx: BankingTxPort, scope: Scope, bankAccountId: string, asOfDate?: Date) {
    const bank = await tx.bankAccount.findFirst({
      where: { id: bankAccountId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId },
    });
    if (!bank) {
      throw new NotFoundException('Bank account not found.');
    }

    const sums = await tx.journalLine.aggregate({
      where: {
        accountId: bank.accountId,
        tenantId: scope.tenantId,
        organizationUnitId: scope.organizationUnitId,
        journalEntry: {
          tenantId: scope.tenantId,
          ...(asOfDate ? { date: { lte: asOfDate } } : {}),
        },
      },
      _sum: { debit: true, credit: true },
    });

    const opening = new Decimal(String(bank.openingBalance));
    const debits = new Decimal(String(sums._sum.debit ?? 0));
    const credits = new Decimal(String(sums._sum.credit ?? 0));

    return {
      bankAccountId: bank.id,
      name: bank.name,
      currencyCode: bank.currencyCode,
      openingBalance: opening.toFixed(4),
      currentBalance: opening.add(debits).sub(credits).toFixed(4),
    };
  }
}
