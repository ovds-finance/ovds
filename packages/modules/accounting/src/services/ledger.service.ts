import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { LedgerEntry } from '../entities/ledger-entry.entity.js';
import { Account } from '../entities/account.entity.js';
import { JournalEntry } from '../entities/journal-entry.entity.js';

export interface TrialBalanceItem {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountType: string;
  debitBalance: number;
  creditBalance: number;
  netBalance: number;
}

export interface AccountLedgerEntry {
  id: string;
  date: Date;
  reference: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

@Injectable()
export class LedgerService {
  constructor(
    @InjectRepository(LedgerEntry)
    private readonly ledgerEntryRepository: Repository<LedgerEntry>,
    @InjectRepository(Account)
    private readonly accountRepository: Repository<Account>,
    @InjectRepository(JournalEntry)
    private readonly journalEntryRepository: Repository<JournalEntry>,
  ) {}

  async getTrialBalance(periodId: string, asOfDate: Date): Promise<TrialBalanceItem[]> {
    const entries = await this.ledgerEntryRepository
      .createQueryBuilder('le')
      .innerJoin('le.account', 'account')
      .innerJoin('le.journalEntry', 'je')
      .where('je.periodId = :periodId', { periodId })
      .andWhere('le.date <= :asOfDate', { asOfDate })
      .select([
        'account.id as accountId',
        'account.code as accountCode',
        'account.name as accountName',
        'account.type as accountType',
        'SUM(le.debit) as totalDebit',
        'SUM(le.credit) as totalCredit',
      ])
      .groupBy('account.id, account.code, account.name, account.type')
      .getRawMany();

    return entries.map((e) => ({
      accountId: e.accountId,
      accountCode: e.accountCode,
      accountName: e.accountName,
      accountType: e.accountType,
      debitBalance: parseFloat(e.totalDebit) || 0,
      creditBalance: parseFloat(e.totalCredit) || 0,
      netBalance: (parseFloat(e.totalDebit) || 0) - (parseFloat(e.totalCredit) || 0),
    }));
  }

  async getAccountLedger(
    accountId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<AccountLedgerEntry[]> {
    const account = await this.accountRepository.findOne({ where: { id: accountId } });
    if (!account) {
      throw new NotFoundException(`Account with ID ${accountId} not found`);
    }

    const entries = await this.ledgerEntryRepository.find({
      where: {
        accountId,
        date: Between(startDate, endDate),
      },
      relations: { journalEntry: true },
      order: { date: 'ASC', createdAt: 'ASC' },
    });

    let runningBalance = 0;
    const openingBalance = await this.getAccountBalance(accountId, startDate);
    runningBalance = openingBalance;

    return entries.map((entry) => {
      runningBalance += entry.debit - entry.credit;
      return {
        id: entry.id,
        date: entry.date,
        reference: entry.journalEntry?.reference || '',
        description: entry.journalEntry?.description || '',
        debit: entry.debit,
        credit: entry.credit,
        balance: runningBalance,
      };
    });
  }

  async getAccountBalance(accountId: string, asOfDate: Date): Promise<number> {
    const result = await this.ledgerEntryRepository
      .createQueryBuilder('le')
      .where('le.accountId = :accountId', { accountId })
      .andWhere('le.date <= :asOfDate', { asOfDate })
      .select('SUM(le.debit - le.credit)', 'balance')
      .getRawOne();

    return parseFloat(result?.balance) || 0;
  }
}