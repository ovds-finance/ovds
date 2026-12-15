import { randomUUID } from 'crypto';

import { Injectable, BadRequestException } from '@nestjs/common';
import Decimal from 'decimal.js';
import { Prisma } from '@ovds/database';
import { CreateLedgerEntryDTO } from '@ovds/dto';

import { PrismaService } from '../common/prisma.service';

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async postJournalEntry(dto: CreateLedgerEntryDTO) {
    if (!dto.lines?.length || dto.lines.length < 2) {
      throw new BadRequestException('A journal entry requires at least two lines (one debit and one credit).');
    }

    let totalDebits = new Decimal(0);
    let totalCredits = new Decimal(0);

    for (const line of dto.lines) {
      let amount: Decimal;
      try {
        amount = new Decimal(String(line.amount));
      } catch {
        throw new BadRequestException(`Invalid journal line amount: ${String(line.amount)}`);
      }
      if (!amount.isFinite() || amount.lte(0)) {
        throw new BadRequestException('Transaction amounts must be positive values.');
      }
      if (line.type === 'DEBIT') totalDebits = totalDebits.plus(amount);
      else if (line.type === 'CREDIT') totalCredits = totalCredits.plus(amount);
      else {
        throw new BadRequestException(`Invalid journal line type: ${String(line.type)}`);
      }
    }

    if (!totalDebits.equals(totalCredits) || totalDebits.isZero()) {
      throw new BadRequestException(
        `Unbalanced Transaction! Debits (${totalDebits.toString()}) must exactly equal Credits (${totalCredits.toString()}).`,
      );
    }

    // 2. Wrap Execution inside isolated SQL ACID Database Transaction
    return this.prisma.$transaction(async (tx) => {
      const postedAt = dto.postedAt ? new Date(dto.postedAt) : new Date();

      const entry = await tx.journalEntry.create({
        data: {
          entryNumber: randomUUID(),
          date: postedAt,
          description: dto.description,
          reference: dto.reference,
          status: 'POSTED',
          period: postedAt.toISOString().slice(0, 7),
          companyId: dto.companyId,
        },
      });

      const journalLinesData = dto.lines.map((line) => ({
        journalEntryId: entry.id,
        accountId: line.accountId,
        debit: line.type === 'DEBIT' ? new Prisma.Decimal(line.amount) : new Prisma.Decimal(0),
        credit: line.type === 'CREDIT' ? new Prisma.Decimal(line.amount) : new Prisma.Decimal(0),
        companyId: dto.companyId,
      }));

      await tx.journalLine.createMany({
        data: journalLinesData,
      });

      // Post immutable ledger entries — one per journal line
      await tx.ledgerEntry.createMany({
        data: dto.lines.map((line) => ({
          journalEntryId: entry.id,
          accountId: line.accountId,
          companyId: dto.companyId,
          debit: line.type === 'DEBIT' ? new Prisma.Decimal(line.amount) : new Prisma.Decimal(0),
          credit: line.type === 'CREDIT' ? new Prisma.Decimal(line.amount) : new Prisma.Decimal(0),
        })),
      });

      return tx.journalEntry.findUnique({
        where: { id: entry.id },
        include: { journalLine: { include: { account: true } }, ledgerEntries: true },
      });
    });
  }
}
