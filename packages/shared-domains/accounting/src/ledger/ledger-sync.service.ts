import { createHash } from 'crypto';
import { Logger } from '@nestjs/common';
import { PrismaClient, JournalEntryStatus } from '@ovds/database';
import { BalancesValidator, type TrialBalanceEntry } from '../balances/balances-validator.js';
import { CurrencyConverter } from '../currency/currency-converter.js';

export interface LedgerSyncResult {
  success: boolean;
  syncedEntries: number;
  failedEntries: number;
  errors: SyncError[];
}

export interface SyncError {
  journalEntryId: string;
  error: string;
}

export interface PostingOptions {
  validateBalances?: boolean;
  allowUnbalanced?: boolean;
  postedBy: string;
}

export class LedgerSyncService {
  private readonly logger = new Logger(LedgerSyncService.name);
  private validator: BalancesValidator;
  private converter: CurrencyConverter;

  constructor(private prisma: PrismaClient) {
    this.validator = new BalancesValidator(prisma);
    this.converter = new CurrencyConverter(prisma);
  }

  async postJournalEntry(
    tenantId: string,
    journalEntryId: string,
    options: PostingOptions
  ): Promise<LedgerSyncResult> {
    const errors: SyncError[] = [];
    let syncedEntries = 0;
    let failedEntries = 0;

    try {
      const entry = await this.prisma.journalEntry.findFirst({
        where: { id: journalEntryId, companyId: tenantId },
        include: { lines: { include: { account: true } } },
      });

      if (!entry) {
        throw new Error(`Journal entry ${journalEntryId} not found`);
      }

      if (entry.status !== JournalEntryStatus.DRAFT) {
        throw new Error(`Journal entry ${journalEntryId} is not in DRAFT status`);
      }

      const validation = await this.validator.validateDoubleEntry(tenantId, journalEntryId);
      if (!validation.isValid && !options.allowUnbalanced) {
        throw new Error(`Validation failed: ${validation.errors.map(e => e.message).join(', ')}`);
      }

      await this.prisma.$transaction(async (tx) => {
        await tx.journalEntry.update({
          where: { id: journalEntryId },
          data: {
            status: JournalEntryStatus.POSTED,
          },
        });

        if (options.validateBalances) {
          const balanceValidation = await this.validator.validateAccountBalances(
            tenantId,
            entry.postingDate
          );
          if (!balanceValidation.isValid) {
            console.warn('Balance validation warnings after posting:', balanceValidation.warnings);
          }
        }
      });

      syncedEntries = 1;
    } catch (error) {
      failedEntries = 1;
      errors.push({
        journalEntryId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }

    return {
      success: failedEntries === 0,
      syncedEntries,
      failedEntries,
      errors,
    };
  }

  async postMultipleEntries(
    tenantId: string,
    journalEntryIds: string[],
    options: PostingOptions
  ): Promise<LedgerSyncResult> {
    const results = await Promise.all(
      journalEntryIds.map(id => this.postJournalEntry(tenantId, id, options))
    );

    return {
      success: results.every(r => r.success),
      syncedEntries: results.reduce((sum, r) => sum + r.syncedEntries, 0),
      failedEntries: results.reduce((sum, r) => sum + r.failedEntries, 0),
      errors: results.flatMap(r => r.errors),
    };
  }

  async reverseJournalEntry(
    tenantId: string,
    journalEntryId: string,
    reversedBy: string,
    reversalDate: Date = new Date()
  ): Promise<LedgerSyncResult> {
    const errors: SyncError[] = [];
    let syncedEntries = 0;
    let failedEntries = 0;

    try {
      const originalEntry = await this.prisma.journalEntry.findFirst({
        where: { id: journalEntryId, companyId: tenantId },
        include: { lines: true },
      });

      if (!originalEntry) {
        throw new Error(`Journal entry ${journalEntryId} not found`);
      }

      if (originalEntry.status !== JournalEntryStatus.POSTED) {
        throw new Error(`Only POSTED entries can be reversed`);
      }

      const reversalKey = `reversal-${originalEntry.id}`;
      const existingReversal = originalEntry.reversedById
        ? originalEntry
        : await this.prisma.journalEntry.findFirst({
            where: { idempotencyKey: reversalKey },
          });

      if (existingReversal) {
        throw new Error(`Journal entry ${journalEntryId} has already been reversed`);
      }

      await this.prisma.$transaction(async (tx) => {
        // Mirror JournalPostingService (packages/kernel/ledger): the reversal
        // extends the per-company hash chain instead of bypassing it.
        const previousEntry = await tx.journalEntry.findFirst({
          where: { companyId: tenantId, status: JournalEntryStatus.POSTED },
          orderBy: { sequenceNo: 'desc' },
          select: { entryHash: true, sequenceNo: true },
        });
        const sequenceNo = previousEntry ? BigInt(previousEntry.sequenceNo) + 1n : 1n;
        const previousHash = previousEntry?.entryHash ?? '0'.repeat(64);
        const entryNumber = `JE-${sequenceNo.toString().padStart(6, '0')}`;
        const description = `Reversal of ${originalEntry.entryNumber}: ${originalEntry.description}`;
        const swappedLines = [...originalEntry.lines]
          .sort((a, b) => a.accountId.localeCompare(b.accountId))
          .map((line) => `${line.accountId}|${line.credit.toString()}|${line.debit.toString()}`)
          .join(';');
        const entryHash = createHash('sha256').update([
          originalEntry.tenantId,
          tenantId,
          sequenceNo.toString(),
          previousHash,
          reversalDate.toISOString(),
          description,
          originalEntry.sourceModule,
          originalEntry.sourceDocumentId,
          originalEntry.sourceSector,
          reversalKey,
          '',
          swappedLines,
        ].join('|')).digest('hex');

        const reversalEntry = await tx.journalEntry.create({
          data: {
            tenantId: originalEntry.tenantId,
            companyId: tenantId,
            entryNumber,
            postingDate: reversalDate,
            sourceSector: originalEntry.sourceSector,
            sourceModule: originalEntry.sourceModule,
            sourceDocumentId: originalEntry.sourceDocumentId,
            idempotencyKey: reversalKey,
            description,
            currency: originalEntry.currency,
            exchangeRate: originalEntry.exchangeRate,
            status: JournalEntryStatus.POSTED,
            sequenceNo,
            previousHash,
            entryHash,
            createdBy: reversedBy,
            lines: {
              create: originalEntry.lines.map((line, index) => ({
                tenantId: originalEntry.tenantId,
                companyId: tenantId,
                lineNo: index + 1,
                accountId: line.accountId,
                debit: line.credit,
                credit: line.debit,
                baseDebit: line.baseCredit,
                baseCredit: line.baseDebit,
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
        });

        await tx.journalEntry.update({
          where: { id: journalEntryId },
          data: {
            status: JournalEntryStatus.REVERSED,
            reversedById: reversalEntry.id,
          },
        });

        syncedEntries = 1;
      });
    } catch (error) {
      failedEntries = 1;
      errors.push({
        journalEntryId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }

    return {
      success: failedEntries === 0,
      syncedEntries,
      failedEntries,
      errors,
    };
  }

  async voidJournalEntry(
    tenantId: string,
    journalEntryId: string,
    _voidedBy: string
  ): Promise<LedgerSyncResult> {
    const errors: SyncError[] = [];
    let syncedEntries = 0;
    let failedEntries = 0;

    try {
      const entry = await this.prisma.journalEntry.findFirst({
        where: { id: journalEntryId, companyId: tenantId },
      });

      if (!entry) {
        throw new Error(`Journal entry ${journalEntryId} not found`);
      }

      if (entry.status === JournalEntryStatus.POSTED) {
        throw new Error(`Cannot void a POSTED entry. Reverse it first.`);
      }

      await this.prisma.journalEntry.update({
        where: { id: journalEntryId },
        data: {
          // EntryStatus has no VOIDED; backend ledger.controller maps void -> REVERSED the same way.
          status: JournalEntryStatus.REVERSED,
        },
      });

      syncedEntries = 1;
    } catch (error) {
      failedEntries = 1;
      errors.push({
        journalEntryId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }

    return {
      success: failedEntries === 0,
      syncedEntries,
      failedEntries,
      errors,
    };
  }

  async recalculateBalances(tenantId: string, asOfDate: Date): Promise<void> {
    const balances = await this.validator.getAccountBalances(tenantId, asOfDate);
    this.logger.log(`Recalculated ${balances.length} account balances for tenant ${tenantId}`);
  }

  async generateFinancialStatements(tenantId: string, asOfDate: Date): Promise<{
    balanceSheet: { assets: TrialBalanceEntry[]; liabilities: TrialBalanceEntry[]; equity: TrialBalanceEntry[] };
    incomeStatement: { revenue: TrialBalanceEntry[]; expenses: TrialBalanceEntry[] };
  }> {
    const trialBalance = await this.validator.getTrialBalance(tenantId, asOfDate);

    const balanceSheet = {
      assets: trialBalance.filter(b => b.accountType === 'ASSET'),
      liabilities: trialBalance.filter(b => b.accountType === 'LIABILITY'),
      equity: trialBalance.filter(b => b.accountType === 'EQUITY'),
    };

    const incomeStatement = {
      revenue: trialBalance.filter(b => b.accountType === 'INCOME'),
      expenses: trialBalance.filter(b => b.accountType === 'EXPENSE'),
    };

    return { balanceSheet, incomeStatement };
  }
}
