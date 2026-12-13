import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { JournalEntry } from '../entities/journal-entry.entity.js';
import { JournalEntryStatus } from '../enums.js';
import { JournalLine } from '../entities/journal-line.entity.js';
import { LedgerEntry } from '../entities/ledger-entry.entity.js';
import { Account } from '../entities/account.entity.js';
import { JournalLineDto } from '../dtos/create-journal-entry.dto.js';

@Injectable()
export class DoubleEntryService {
  constructor(
    @InjectRepository(JournalEntry)
    private readonly journalEntryRepository: Repository<JournalEntry>,
    @InjectRepository(JournalLine)
    private readonly journalLineRepository: Repository<JournalLine>,
    @InjectRepository(LedgerEntry)
    private readonly ledgerEntryRepository: Repository<LedgerEntry>,
    @InjectRepository(Account)
    private readonly accountRepository: Repository<Account>,
  ) {}

  async validate(lines: JournalLineDto[]): Promise<void> {
    const totalDebits = lines.reduce((sum, line) => sum + (line.debit || 0), 0);
    const totalCredits = lines.reduce((sum, line) => sum + (line.credit || 0), 0);

    if (Math.abs(totalDebits - totalCredits) > 0.01) {
      throw new BadRequestException(
        `Double-entry validation failed: Total debits (${totalDebits}) must equal total credits (${totalCredits})`
      );
    }

    // Validate each line has either debit or credit (but not both)
    for (const line of lines) {
      if ((line.debit || 0) > 0 && (line.credit || 0) > 0) {
        throw new BadRequestException(
          `Line for account ${line.accountId} cannot have both debit and credit`
        );
      }
      if ((line.debit || 0) === 0 && (line.credit || 0) === 0) {
        throw new BadRequestException(
          `Line for account ${line.accountId} must have either debit or credit`
        );
      }
    }

    // Validate accounts exist and allow posting
    const accountIds = lines.map((l) => l.accountId);
    const accounts = await this.accountRepository.findBy({ id: In(accountIds) });
    
    for (const line of lines) {
      const account = accounts.find((a: Account) => a.id === line.accountId);
      if (!account) {
        throw new BadRequestException(`Account ${line.accountId} not found`);
      }
      if (!account.allowPosting) {
        throw new BadRequestException(`Account ${account.code} (${account.name}) does not allow posting`);
      }
    }
  }

  async postToLedger(journalEntry: JournalEntry): Promise<void> {
    if (journalEntry.status !== JournalEntryStatus.DRAFT) {
      throw new BadRequestException('Only draft entries can be posted');
    }

    const lines = await this.journalLineRepository.find({
      where: { journalEntryId: journalEntry.id },
      relations: { account: true },
    });

    await this.validate(lines.map(l => ({
      accountId: l.accountId,
      debit: l.debit,
      credit: l.credit,
    })));

    const ledgerEntries = lines.map((line) => {
      // Calculate running balance
      // This is simplified - in reality you'd calculate the running balance
      return this.ledgerEntryRepository.create({
        journalEntryId: journalEntry.id,
        accountId: line.accountId,
        date: journalEntry.date,
        debit: line.debit,
        credit: line.credit,
        balance: 0, // Would calculate running balance
        costCenterId: line.costCenterId,
      });
    });

    await this.ledgerEntryRepository.save(ledgerEntries);
  }

  async reverseFromLedger(journalEntry: JournalEntry): Promise<void> {
    await this.ledgerEntryRepository.delete({ journalEntryId: journalEntry.id });
  }

  async createReversingEntry(originalEntryId: string, reversalDate: Date, userId: string): Promise<JournalEntry> {
    const originalEntry = await this.journalEntryRepository.findOne({
      where: { id: originalEntryId },
      relations: { lines: { account: true } },
    });

    if (!originalEntry) {
      throw new NotFoundException(`Original entry ${originalEntryId} not found`);
    }

    if (originalEntry.status !== JournalEntryStatus.POSTED) {
      throw new BadRequestException('Can only reverse posted entries');
    }

    // Create reversing entry with swapped debits/credits
    const reversingLines = originalEntry.lines.map((line) => ({
      accountId: line.accountId,
      debit: line.credit,
      credit: line.debit,
      description: `Reversal of ${originalEntry.reference}: ${line.description}`,
      costCenterId: line.costCenterId,
      taxId: line.taxId,
    }));

    const reversingEntry = this.journalEntryRepository.create({
      date: reversalDate,
      reference: `REV-${originalEntry.reference}`,
      description: `Reversal of journal entry ${originalEntry.reference}`,
      status: JournalEntryStatus.POSTED,
      periodId: originalEntry.periodId,
      sourceDocumentId: originalEntry.id,
      sourceDocumentType: 'REVERSAL',
      createdById: userId,
    });

    const savedEntry = await this.journalEntryRepository.save(reversingEntry);

    const lines = reversingLines.map((line) => this.journalLineRepository.create({
      ...line,
      journalEntryId: savedEntry.id,
    }));
    await this.journalLineRepository.save(lines);

    // Post to ledger
    await this.postToLedger(savedEntry);

    return this.journalEntryRepository.findOne({
      where: { id: savedEntry.id },
      relations: { lines: { account: true } },
    }) as Promise<JournalEntry>;
  }
}