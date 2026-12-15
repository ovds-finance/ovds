import { describe, it, expect } from 'vitest';
import { BadRequestException, UnprocessableEntityException } from '@nestjs/common';
import { validateDoubleEntry } from './ledger.controller';

describe('validateDoubleEntry (LedgerController)', () => {
  it('accepts a balanced entry with numeric and string amounts', () => {
    expect(() =>
      validateDoubleEntry([
        { accountId: 'a', debit: 115, credit: 0 },
        { accountId: 'b', debit: 0, credit: '100.0000' },
        { accountId: 'c', debit: '0', credit: 15 },
      ]),
    ).not.toThrow();
  });

  it('rejects imbalance below the old 0.01 tolerance (exact Decimal equality)', () => {
    expect(() =>
      validateDoubleEntry([
        { accountId: 'a', debit: '100.0000', credit: 0 },
        { accountId: 'b', debit: 0, credit: '99.9950' },
      ]),
    ).toThrow(UnprocessableEntityException);
  });

  it('rejects fewer than two lines', () => {
    expect(() => validateDoubleEntry([{ accountId: 'a', debit: 1, credit: 0 }])).toThrow(
      BadRequestException,
    );
  });

  it('rejects negative and dual-sided lines instead of masking them with || 0', () => {
    expect(() =>
      validateDoubleEntry([
        { accountId: 'a', debit: -5, credit: 0 },
        { accountId: 'b', debit: 0, credit: 5 },
      ]),
    ).toThrow(/cannot be negative/);
    expect(() =>
      validateDoubleEntry([
        { accountId: 'a', debit: 5, credit: 5 },
        { accountId: 'b', debit: 0, credit: 0 },
      ]),
    ).toThrow(/both debit and credit/);
  });

  it('rejects non-numeric amounts', () => {
    expect(() =>
      validateDoubleEntry([
        { accountId: 'a', debit: 'abc', credit: 0 },
        { accountId: 'b', debit: 0, credit: 1 },
      ]),
    ).toThrow(/Invalid debit amount/);
  });
});
