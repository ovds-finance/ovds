import { Injectable, BadRequestException, ConflictException, Inject } from '@nestjs/common';
import Decimal from 'decimal.js';

import { PRISMA_CLIENT, type PrismaServiceLike } from '../tokens';

/** Journal transaction type — mirrors Prisma TransactionType enum */
export const TransactionType = {
  SALE: 'SALE',
  PURCHASE: 'PURCHASE',
  PAYMENT: 'PAYMENT',
  RECEIPT: 'RECEIPT',
  ADJUSTMENT: 'ADJUSTMENT',
  TRANSFER: 'TRANSFER',
  OPENING_BALANCE: 'OPENING_BALANCE',
  CLOSING_BALANCE: 'CLOSING_BALANCE',
  DEPRECIATION: 'DEPRECIATION',
  ACCRUAL: 'ACCRUAL',
  PREPAYMENT: 'PREPAYMENT',
  TAX: 'TAX',
  PAYROLL: 'PAYROLL',
  EXPENSE: 'EXPENSE',
  REVENUE: 'REVENUE',
  OTHER: 'OTHER',
} as const;

export type TransactionType = typeof TransactionType[keyof typeof TransactionType];

/** Ledger entry type — mirrors Prisma EntryType enum */
export const EntryType = {
  DEBIT: 'DEBIT',
  CREDIT: 'CREDIT',
} as const;

export type EntryType = typeof EntryType[keyof typeof EntryType];

export interface EntryInput {
  accountId: string;
  type: EntryType;
  /** Money as a decimal string preferred; numbers are converted via String() to avoid binary-float drift. */
  amount: string | number;
  vatAmount: string | number;
}

export interface JournalPayload {
  tenantId: string;
  referenceNumber: string;
  type: TransactionType;
  narration: string;
  isOfflineIssued: boolean;
  entries: EntryInput[];
}

function money(value: string | number | undefined, field: string): Decimal {
  try {
    return new Decimal(String(value ?? 0));
  } catch {
    throw new BadRequestException(`Invalid ${field}: ${String(value)}`);
  }
}

@Injectable()
export class LedgerEngineService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaServiceLike) {}

  async postJournalTransaction(payload: JournalPayload) {
    if (!payload.entries?.length || payload.entries.length < 2) {
      throw new BadRequestException('A journal entry requires at least two lines (one debit and one credit).');
    }

    let totalDebits = new Decimal(0);
    let totalCredits = new Decimal(0);

    for (const entry of payload.entries) {
      if (!entry.accountId) {
        throw new BadRequestException('Every journal line requires an accountId.');
      }
      const entryAmt = money(entry.amount, 'journal line amount');
      const vatAmt = money(entry.vatAmount, 'journal line vatAmount');
      if (!entryAmt.isFinite() || entryAmt.lte(0)) {
        throw new BadRequestException('Journal line amounts must be finite and positive.');
      }
      if (!vatAmt.isFinite() || vatAmt.lt(0)) {
        throw new BadRequestException('Journal line vatAmount must be finite and non-negative.');
      }
      if (entry.type === EntryType.DEBIT) {
        totalDebits = totalDebits.plus(entryAmt);
      } else if (entry.type === EntryType.CREDIT) {
        totalCredits = totalCredits.plus(entryAmt);
      } else {
        throw new BadRequestException(`Invalid journal line type: ${String(entry.type)}`);
      }
    }

    if (totalDebits.isZero() || !totalDebits.equals(totalCredits)) {
      throw new BadRequestException(
        `Imbalanced Accounting Ledger Equation: Total Debits [${totalDebits.toString()}] must exactly equal Total Credits [${totalCredits.toString()}]`
      );
    }

    return this.prisma.$transaction(async (tx: any) => {
      const tenantExists = await tx.taxpayerTenant.findUnique({
        where: { id: payload.tenantId },
      });
      if (!tenantExists) {
        throw new BadRequestException(`Tenant Identity Context [${payload.tenantId}] unregistered.`);
      }

      // Idempotent replay: referenceNumber is unique (generated schema JournalTransaction.referenceNumber @unique).
      // Same tenant retry returns the already-posted transaction without duplicating ledger lines;
      // a cross-tenant collision is a conflict, never a silent reuse.
      const existing = await tx.journalTransaction.findUnique({
        where: { referenceNumber: payload.referenceNumber },
      });
      if (existing) {
        if (existing.tenantId !== payload.tenantId) {
          throw new ConflictException(
            `referenceNumber [${payload.referenceNumber}] already posted by another tenant.`,
          );
        }
        return existing;
      }

      const transaction = await tx.journalTransaction.create({
        data: {
          tenantId: payload.tenantId,
          referenceNumber: payload.referenceNumber,
          type: payload.type,
          narration: payload.narration,
          isOfflineIssued: payload.isOfflineIssued,
        },
      });

      const entryPromises = payload.entries.map((entry) =>
        tx.ledgerEntry.create({
          data: {
            transactionId: transaction.id,
            accountId: entry.accountId,
            type: entry.type,
            amount: new Decimal(String(entry.amount)),
            vatAmount: new Decimal(String(entry.vatAmount ?? 0)),
          },
        })
      );

      await Promise.all(entryPromises);
      return transaction;
    });
  }
}