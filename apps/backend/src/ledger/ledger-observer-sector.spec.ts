import { Logger } from '@nestjs/common';
import { SectorRuleRegistry } from '@ovds/core';
import { createConstructionSectorModule } from '@ovds/core/kernel/sectors';
import { describe, expect, it } from 'vitest';

import type { PrismaService } from '../common/prisma.service';
import type { SectorConfigurationService } from '../core/sector-configuration.service';
import { applySectorRules } from './ledger-observer.service';

/**
 * Regression tests for the sector gap fixes:
 * - trigger must come from entry.trigger (domain observer), not from
 *   entry.reference (an invoice number like INV-001 never matches)
 * - amount must be total debits, not debit+credit (which doubles it)
 * - account resolution must query by seed CoA codes, not systemCodes
 * - an unseeded leg must skip the whole rule, never half-post a pair
 */

const logger = new Logger('test');

function registryWithConstruction(): SectorRuleRegistry {
  const registry = new SectorRuleRegistry();
  registry.register(createConstructionSectorModule().descriptor());
  return registry;
}

function sectorConfig(key: string | null): SectorConfigurationService {
  return {
    getCompanySectorTemplate: async () => (key ? { key } : null),
  } as unknown as SectorConfigurationService;
}

function prismaWithAccounts(codes: string[]): PrismaService {
  return {
    account: {
      findMany: async ({ where }: { where: { code: { in: string[] } } }) =>
        codes
          .filter((code) => where.code.in.includes(code))
          .map((code) => ({ id: `acc-${code}`, code })),
    },
  } as unknown as PrismaService;
}

const baseLines = [
  { accountId: 'acc-ar', companyId: 'co-1', debit: 115, credit: 0, description: 'AR' },
  { accountId: 'acc-rev', companyId: 'co-1', debit: 0, credit: 100, description: 'Revenue' },
  { accountId: 'acc-vat', companyId: 'co-1', debit: 0, credit: 15, description: 'VAT' },
];
const date = new Date('2026-01-15');

describe('applySectorRules', () => {
  it('applies CONTRACT_PROGRESS_BILLING rule from entry.trigger with amount = total debits (not doubled)', async () => {
    const lines = await applySectorRules(
      sectorConfig('construction'),
      registryWithConstruction(),
      prismaWithAccounts(['1440', '1450', '4200']),
      'co-1',
      'CONTRACT_PROGRESS_BILLING',
      'INV-001',
      baseLines,
      date,
      logger,
    );

    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatchObject({ accountId: 'acc-1450', debit: 11.5, credit: 0 });
    expect(lines[1]).toMatchObject({ accountId: 'acc-1440', debit: 103.5, credit: 0 });
    expect(lines[2]).toMatchObject({ accountId: 'acc-4200', debit: 0, credit: 115 });
  });

  it('does not derive trigger from an invoice-number reference', async () => {
    const lines = await applySectorRules(
      sectorConfig('construction'),
      registryWithConstruction(),
      prismaWithAccounts(['1250', '4150']),
      'co-1',
      undefined,
      'INV-001',
      baseLines,
      date,
      logger,
    );

    expect(lines).toEqual([]);
  });

  it('skips the whole rule when a seed account is missing for the tenant', async () => {
    const lines = await applySectorRules(
      sectorConfig('construction'),
      registryWithConstruction(),
      prismaWithAccounts(['1440', '1450']), // 4200 missing
      'co-1',
      'CONTRACT_PROGRESS_BILLING',
      'INV-001',
      baseLines,
      date,
      logger,
    );

    expect(lines).toEqual([]);
  });

  it('returns no lines when the company has no sector template', async () => {
    const lines = await applySectorRules(
      sectorConfig(null),
      registryWithConstruction(),
      prismaWithAccounts(['1440', '1450', '4200']),
      'co-1',
      'CONTRACT_PROGRESS_BILLING',
      'INV-001',
      baseLines,
      date,
      logger,
    );

    expect(lines).toEqual([]);
  });
});
