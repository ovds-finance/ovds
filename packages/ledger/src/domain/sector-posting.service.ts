import { Injectable, BadRequestException, Inject } from '@nestjs/common';
import Decimal from 'decimal.js';

import { PRISMA_CLIENT, type PrismaServiceLike } from '../tokens';
import {
  EntryType,
  LedgerEngineService,
  type EntryInput,
  type JournalPayload,
} from './ledger-engine.service';

export interface SectorJournalLineLike {
  accountId?: string;
  systemCode?: string;
  debit: string;
  credit: string;
  description?: string;
}

export interface PostingRuleContextLike {
  companyId: string;
  sector: string;
  trigger: string;
  aggregateId?: string;
  amount?: string;
  dimensions?: Record<string, string>;
}

export interface SectorDescriptorLike {
  sector: string;
  chartOfAccountsSeed: { code: string; systemCode?: string }[];
  postingRules: { on: string; lines: (ctx: PostingRuleContextLike) => SectorJournalLineLike[] }[];
  validators: { packId: string; name: string; validate: (ctx: PostingRuleContextLike) => string[] }[];
}

export function sectorLinesToEntries(
  lines: SectorJournalLineLike[],
  resolveAccountId: (line: SectorJournalLineLike) => string,
): EntryInput[] {
  return lines.map((line) => {
    const debit = new Decimal(line.debit || 0);
    const credit = new Decimal(line.credit || 0);

    if (debit.lt(0) || credit.lt(0)) {
      throw new BadRequestException('Sector posting line amounts cannot be negative.');
    }
    if (debit.gt(0) && credit.gt(0)) {
      throw new BadRequestException('A sector posting line cannot have both debit and credit.');
    }
    if (debit.eq(0) && credit.eq(0)) {
      throw new BadRequestException('A sector posting line cannot be zero on both sides.');
    }

    const isDebit = debit.gt(0);
    return {
      accountId: resolveAccountId(line),
      type: isDebit ? EntryType.DEBIT : EntryType.CREDIT,
      amount: (isDebit ? debit : credit).toFixed(4),
      vatAmount: '0',
    };
  });
}

@Injectable()
export class SectorPostingService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaServiceLike,
    private readonly ledger: LedgerEngineService,
  ) {}

  async postJournalWithSector(
    payload: JournalPayload,
    descriptor: SectorDescriptorLike,
    trigger: string,
    opts?: { amount?: string; dimensions?: Record<string, string> },
  ) {
    const ctx: PostingRuleContextLike = {
      companyId: payload.tenantId,
      sector: descriptor.sector,
      trigger,
      aggregateId: payload.referenceNumber,
      amount: opts?.amount,
      dimensions: opts?.dimensions,
    };

    const validationErrors = descriptor.validators.flatMap((validator) => validator.validate(ctx));
    if (validationErrors.length) {
      throw new BadRequestException(`Sector validation failed: ${validationErrors.join('; ')}`);
    }

    const lines = descriptor.postingRules
      .filter((rule) => rule.on === trigger)
      .flatMap((rule) => rule.lines(ctx));

    if (!lines.length) {
      return this.ledger.postJournalTransaction(payload);
    }

    const accounts = (await this.prisma.chartOfAccount.findMany({
      where: { tenantId: payload.tenantId },
    })) as { id: string; code: string }[];
    const accountIdByCode = new Map(accounts.map((acc) => [acc.code, acc.id]));
    const codeBySystemCode = new Map(
      descriptor.chartOfAccountsSeed
        .filter((acc) => acc.systemCode)
        .map((acc) => [acc.systemCode as string, acc.code]),
    );

    const resolveAccountId = (line: SectorJournalLineLike): string => {
      if (line.accountId) return line.accountId;
      if (!line.systemCode) {
        throw new BadRequestException('Sector posting line needs accountId or systemCode.');
      }
      const code = codeBySystemCode.get(line.systemCode);
      const accountId = code ? accountIdByCode.get(code) : undefined;
      if (!accountId) {
        throw new BadRequestException(
          `Sector systemCode "${line.systemCode}" is not seeded for tenant ${payload.tenantId}.`,
        );
      }
      return accountId;
    };

    const sectorEntries = sectorLinesToEntries(lines, resolveAccountId);

    return this.ledger.postJournalTransaction({
      ...payload,
      entries: [...payload.entries, ...sectorEntries],
    });
  }
}
