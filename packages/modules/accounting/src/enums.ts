/**
 * Local enum definitions for the accounting backend module.
 * These mirror the type aliases in @ovds/contracts but as proper TypeScript
 * enums so they can be used with TypeORM column({ type: 'enum' }) and
 * class-validator @IsEnum() decorators.
 */

export enum AccountType {
  ASSET = 'ASSET',
  LIABILITY = 'LIABILITY',
  EQUITY = 'EQUITY',
  REVENUE = 'REVENUE',
  EXPENSE = 'EXPENSE',
}

export enum AccountCategory {
  CASH = 'CASH',
  BANK = 'BANK',
  ACCOUNTS_RECEIVABLE = 'ACCOUNTS_RECEIVABLE',
  ACCOUNTS_PAYABLE = 'ACCOUNTS_PAYABLE',
  INVENTORY = 'INVENTORY',
  FIXED_ASSET = 'FIXED_ASSET',
  CURRENT_ASSET = 'CURRENT_ASSET',
  CURRENT_LIABILITY = 'CURRENT_LIABILITY',
  LONG_TERM_LIABILITY = 'LONG_TERM_LIABILITY',
  EQUITY = 'EQUITY',
  REVENUE = 'REVENUE',
  OTHER_INCOME = 'OTHER_INCOME',
  OPERATING_EXPENSE = 'OPERATING_EXPENSE',
  COST_OF_GOODS_SOLD = 'COST_OF_GOODS_SOLD',
  OTHER_EXPENSE = 'OTHER_EXPENSE',
}

export enum JournalEntryStatus {
  DRAFT = 'DRAFT',
  POSTED = 'POSTED',
  REVERSED = 'REVERSED',
  VOIDED = 'VOIDED',
}
