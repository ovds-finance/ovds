import { Injectable, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService, type SectorCode } from '@ovds/database';
import * as crypto from 'crypto';
import Decimal from 'decimal.js';

export interface JournalPostingContext {
  tenantId: string;
  companyId: string;
  postingDate: Date;
  description: string;
  sourceModule: string;
  sourceDocumentId: string;
  sourceSector: SectorCode;
  lines: JournalLineInput[];
  idempotencyKey: string;
  createdBy: string;
  currency?: string;
  exchangeRate?: number;
  morIrn?: string;
}

export interface JournalLineInput {
  accountId: string;
  debit: string | number;
  credit: string | number;
  baseDebit?: string | number;
  baseCredit?: string | number;
  costCenterId?: string;
  projectId?: string;
  fundId?: string;
  grantId?: string;
  budgetVoteId?: string;
  branchId?: string;
  subLedgerType?: string;
  subLedgerRefId?: string;
}

export interface PostingResult {
  journalEntryId: string;
  entryNumber: string;
  entryHash: string;
  sequenceNo: number;
  previousHash: string;
  linesCreated: number;
  postedAt: Date;
}

const GENESIS_HASH = '0'.repeat(64);

@Injectable()
export class JournalPostingService {
  constructor(private readonly prisma: PrismaService) {}

  async postJournal(ctx: JournalPostingContext): Promise<PostingResult> {
    const existing = await this.prisma.journalEntry.findFirst({
      where: {
        tenantId: ctx.tenantId,
        companyId: ctx.companyId,
        idempotencyKey: ctx.idempotencyKey,
      },
    });

    if (existing) {
      throw new ConflictException(`Duplicate journal entry with idempotency key: ${ctx.idempotencyKey}`);
    }

    this.validateBalance(ctx.lines);

    const previousEntry = await this.prisma.journalEntry.findFirst({
      where: {
        tenantId: ctx.tenantId,
        companyId: ctx.companyId,
        status: 'POSTED',
      },
      orderBy: { sequenceNo: 'desc' },
      select: { entryHash: true, sequenceNo: true },
    });

    const sequenceNo = previousEntry ? BigInt(previousEntry.sequenceNo) + 1n : 1n;
    const previousHash = previousEntry?.entryHash ?? GENESIS_HASH;
    const entryNumber = `JE-${sequenceNo.toString().padStart(6, '0')}`;
    const currency = ctx.currency ?? 'ETB';
    const exchangeRate = new Decimal(ctx.exchangeRate ?? 1);

    const entryHash = this.calculateHash(this.buildEntryContent({
      tenantId: ctx.tenantId,
      companyId: ctx.companyId,
      postingDate: ctx.postingDate,
      description: ctx.description,
      sourceModule: ctx.sourceModule,
      sourceDocumentId: ctx.sourceDocumentId,
      sourceSector: ctx.sourceSector,
      idempotencyKey: ctx.idempotencyKey,
      morIrn: ctx.morIrn,
      sequenceNo,
      previousHash,
      lines: ctx.lines,
    }));

    const result = await this.prisma.$transaction(async (tx) => {
      const journalEntry = await tx.journalEntry.create({
        data: {
          tenantId: ctx.tenantId,
          companyId: ctx.companyId,
          entryNumber,
          postingDate: ctx.postingDate,
          sourceSector: ctx.sourceSector,
          sourceModule: ctx.sourceModule,
          sourceDocumentId: ctx.sourceDocumentId,
          idempotencyKey: ctx.idempotencyKey,
          description: ctx.description,
          currency,
          exchangeRate,
          status: 'POSTED',
          sequenceNo,
          previousHash,
          entryHash,
          morIrn: ctx.morIrn,
          createdBy: ctx.createdBy,
          lines: {
            create: ctx.lines.map((line, index) => ({
              tenantId: ctx.tenantId,
              companyId: ctx.companyId,
              lineNo: index + 1,
              accountId: line.accountId,
              debit: new Decimal(line.debit),
              credit: new Decimal(line.credit),
              baseDebit: new Decimal(line.baseDebit ?? line.debit),
              baseCredit: new Decimal(line.baseCredit ?? line.credit),
              costCenterId: line.costCenterId,
              projectId: line.projectId,
              fundId: line.fundId,
              grantId: line.grantId,
              budgetVoteId: line.budgetVoteId,
              branchId: line.branchId,
              subLedgerType: line.subLedgerType,
              subLedgerRefId: line.subLedgerRefId,
            })),
          },
        },
        include: { lines: true },
      });

      await tx.ledgerEntry.createMany({
        data: ctx.lines.map((line) => ({
          tenantId: ctx.tenantId,
          companyId: ctx.companyId,
          journalEntryId: journalEntry.id,
          accountId: line.accountId,
          debit: new Decimal(line.debit),
          credit: new Decimal(line.credit),
          baseDebit: new Decimal(line.baseDebit ?? line.debit),
          baseCredit: new Decimal(line.baseCredit ?? line.credit),
          currency,
          exchangeRate,
        })),
      });

      return journalEntry;
    });

    return {
      journalEntryId: result.id,
      entryNumber: result.entryNumber,
      entryHash: result.entryHash,
      sequenceNo: Number(result.sequenceNo),
      previousHash: result.previousHash,
      linesCreated: ctx.lines.length,
      postedAt: new Date(),
    };
  }

  private validateBalance(lines: JournalLineInput[]): void {
    let totalDebit = new Decimal(0);
    let totalCredit = new Decimal(0);

    for (const line of lines) {
      totalDebit = totalDebit.plus(new Decimal(line.debit));
      totalCredit = totalCredit.plus(new Decimal(line.credit));
    }

    if (!totalDebit.equals(totalCredit)) {
      throw new BadRequestException(
        `Journal entry out of balance: Debits=${totalDebit.toFixed(2)}, Credits=${totalCredit.toFixed(2)}`
      );
    }

    if (totalDebit.eq(0) && totalCredit.eq(0)) {
      throw new BadRequestException('Journal entry must have at least one non-zero line');
    }
  }

  private buildEntryContent(data: {
    tenantId: string;
    companyId: string;
    postingDate: Date;
    description: string;
    sourceModule: string;
    sourceDocumentId: string;
    sourceSector: string;
    idempotencyKey: string;
    morIrn?: string | null;
    sequenceNo: bigint | number;
    previousHash: string;
    lines: { accountId: string; debit: string | number; credit: string | number }[];
  }): string {
    const sortedLines = [...data.lines].sort((a, b) => a.accountId.localeCompare(b.accountId));
    const linesContent = sortedLines
      .map((line) => `${line.accountId}|${line.debit}|${line.credit}`)
      .join(';');

    return [
      data.tenantId,
      data.companyId,
      data.sequenceNo.toString(),
      data.previousHash,
      data.postingDate.toISOString(),
      data.description,
      data.sourceModule,
      data.sourceDocumentId,
      data.sourceSector,
      data.idempotencyKey,
      data.morIrn ?? '',
      linesContent,
    ].join('|');
  }

  private calculateHash(content: string): string {
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  async verifyChain(tenantId: string, companyId: string): Promise<{ valid: boolean; brokenAt?: number; details: string[] }> {
    const entries = await this.prisma.journalEntry.findMany({
      where: {
        tenantId,
        companyId,
        status: 'POSTED',
      },
      orderBy: { sequenceNo: 'asc' },
      select: {
        id: true,
        tenantId: true,
        companyId: true,
        sequenceNo: true,
        entryHash: true,
        previousHash: true,
        postingDate: true,
        description: true,
        sourceModule: true,
        sourceDocumentId: true,
        sourceSector: true,
        idempotencyKey: true,
        morIrn: true,
        lines: {
          select: {
            accountId: true,
            debit: true,
            credit: true,
          },
        },
      },
    });

    const details: string[] = [];
    let previousHash = GENESIS_HASH;

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const seq = Number(entry.sequenceNo);

      if (seq !== i + 1) {
        details.push(`Sequence gap at entry ${entry.id}: expected ${i + 1}, got ${seq}`);
        return { valid: false, brokenAt: seq, details };
      }

      if (entry.previousHash !== previousHash) {
        details.push(`Hash chain broken at entry ${entry.id}: previousHash mismatch`);
        return { valid: false, brokenAt: seq, details };
      }

      const entryContent = this.buildEntryContent({
        tenantId: entry.tenantId,
        companyId: entry.companyId,
        postingDate: entry.postingDate,
        description: entry.description,
        sourceModule: entry.sourceModule,
        sourceDocumentId: entry.sourceDocumentId,
        sourceSector: entry.sourceSector,
        idempotencyKey: entry.idempotencyKey,
        morIrn: entry.morIrn,
        sequenceNo: entry.sequenceNo,
        previousHash: entry.previousHash,
        lines: entry.lines.map((l) => ({
          accountId: l.accountId,
          debit: l.debit.toString(),
          credit: l.credit.toString(),
        })),
      });

      if (this.calculateHash(entryContent) !== entry.entryHash) {
        details.push(`Hash mismatch at entry ${entry.id}: content has been modified`);
        return { valid: false, brokenAt: seq, details };
      }

      previousHash = entry.entryHash;
      details.push(`Entry ${seq} (${entry.id}): OK`);
    }

    return { valid: true, details };
  }

  async getEntryByHash(tenantId: string, companyId: string, entryHash: string) {
    return this.prisma.journalEntry.findFirst({
      where: {
        tenantId,
        companyId,
        entryHash,
      },
      include: { lines: true },
    });
  }

  async getEntriesByIdempotencyKey(tenantId: string, companyId: string, idempotencyKey: string) {
    return this.prisma.journalEntry.findMany({
      where: {
        tenantId,
        companyId,
        idempotencyKey,
      },
      include: { lines: true },
    });
  }
}
