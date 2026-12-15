import { describe, it, expect } from 'vitest';
import { createSectorModules, createBankSectorModule, createCommercialSectorModule } from './sectors';
import { SECTOR_DEFINITIONS, SECTOR_IDS, validateSectorDescriptor } from './sector-plugin';
import type { PostingRuleContext } from './sector-plugin';

const ctx = (overrides: Partial<PostingRuleContext> = {}): PostingRuleContext => ({
  companyId: 'tenant-1',
  sector: 'bank',
  trigger: 'ACCRUAL',
  ...overrides,
});

describe('sector ModuleApps', () => {
  it('creates all six sectors via factories, each descriptor valid and aligned with SECTOR_DEFINITIONS', () => {
    const modules = createSectorModules();

    expect(modules).toHaveLength(6);
    expect(modules.map((m) => m.sector)).toEqual([...SECTOR_IDS]);
    expect(new Set(modules.map((m) => m.info.name)).size).toBe(6);

    for (const mod of modules) {
      const descriptor = mod.descriptor();
      expect(validateSectorDescriptor(descriptor)).toEqual([]);
      expect(descriptor.primaryFramework).toBe(SECTOR_DEFINITIONS[mod.sector].primaryFramework);
      expect(descriptor.compliancePacks).toEqual(SECTOR_DEFINITIONS[mod.sector].compliancePacks);
      expect(mod.dependsOn).toEqual(SECTOR_DEFINITIONS[mod.sector].dependsOn);
      expect(mod.installType).toBe('app');
    }
  });

  it('bank ECL rule is a balanced pair with amount and a no-op without', () => {
    const rule = createBankSectorModule().postingRules()[0];

    expect(rule.lines(ctx())).toEqual([]);
    const lines = rule.lines(ctx({ amount: '250.0000' }));
    expect(lines).toEqual([
      expect.objectContaining({ systemCode: 'IMPAIRMENT_EXPENSE', debit: '250.0000', credit: '0' }),
      expect.objectContaining({ systemCode: 'ECL_ALLOWANCE', debit: '0', credit: '250.0000' }),
    ]);
  });

  it('commercial discount rule only fires on early-discount dimension', () => {
    const rule = createCommercialSectorModule().postingRules()[0];
    const base = ctx({ sector: 'commercial', trigger: 'PAYMENT', amount: '10.0000' });

    expect(rule.lines(base)).toEqual([]);
    expect(rule.lines({ ...base, dimensions: { earlyDiscount: 'true' } })).toHaveLength(2);
  });

  it('factories return fresh instances', () => {
    expect(createBankSectorModule()).not.toBe(createBankSectorModule());
  });
});
