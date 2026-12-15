import { describe, it, expect } from 'vitest';
import { SectorModuleApp, SECTOR_DEFINITIONS, SECTOR_IDS, validateSectorDescriptor } from './sector-plugin';
import type { SectorPluginOptions } from './sector-plugin';

class TestSectorModule extends SectorModuleApp {
  constructor(options: SectorPluginOptions) {
    super({ version: '1.0.0', description: '', author: 'test', category: 'sector', icon: 'Test', ...options });
  }
  async register(): Promise<void> {
    this.markRegistered();
  }
  async boot(): Promise<void> {
    this.markBooted();
  }
}

function createBankModule() {
  return new TestSectorModule({
    name: 'bank',
    displayName: 'Banking',
    sector: 'bank',
    primaryFramework: 'IFRS',
    chartOfAccountsSeed: [
      { code: '1100', name: 'Customer Loans', type: 'ASSET', systemCode: 'LOANS', isSystem: true },
      { code: '2100', name: 'Customer Deposits', type: 'LIABILITY', systemCode: 'DEPOSITS', isSystem: true },
    ],
    statementMapping: [{ section: 'assets', label: 'Loans and advances', accountCodes: ['1100'] }],
    validators: [{ packId: 'ifrs-full', name: 'ecl-present', validate: () => [] }],
  });
}

describe('SectorModuleApp', () => {
  it('exposes a valid descriptor with default compliance packs from SECTOR_DEFINITIONS', () => {
    const mod = createBankModule();
    const descriptor = mod.descriptor();

    expect(descriptor.sector).toBe('bank');
    expect(descriptor.compliancePacks).toEqual(SECTOR_DEFINITIONS.bank.compliancePacks);
    expect(validateSectorDescriptor(descriptor)).toEqual([]);
  });

  it('rejects duplicate account codes and systemCodes', () => {
    const errors = validateSectorDescriptor({
      sector: 'commercial',
      primaryFramework: 'IFRS_FOR_SMES',
      compliancePacks: [],
      chartOfAccountsSeed: [
        { code: '1000', name: 'Cash', type: 'ASSET', systemCode: 'CASH' },
        { code: '1000', name: 'Cash again', type: 'ASSET', systemCode: 'CASH' },
      ],
      postingRules: [],
      statementMapping: [],
      validators: [],
    });

    expect(errors).toContain('duplicate account code: 1000');
    expect(errors).toContain('duplicate systemCode: CASH');
  });

  it('rejects statement lines without account codes and validators without packId', () => {
    const errors = validateSectorDescriptor({
      sector: 'ngo',
      primaryFramework: 'IPSAS',
      compliancePacks: [],
      chartOfAccountsSeed: [],
      postingRules: [{ on: '', lines: () => [] }],
      statementMapping: [{ section: 'funds', label: 'Restricted', accountCodes: [] }],
      validators: [{ packId: '', name: 'orphan', validate: () => [] }],
    });

    expect(errors).toContain('statement line "Restricted" has no accountCodes');
    expect(errors).toContain('validator "orphan" missing packId');
    expect(errors).toContain('posting rule missing trigger (on)');
  });

  it('defines all six unified sectors with a framework and kernel dependencies', () => {
    expect(SECTOR_IDS).toEqual(['bank', 'government', 'manufacturing', 'ngo', 'construction', 'commercial']);
    for (const sector of SECTOR_IDS) {
      expect(SECTOR_DEFINITIONS[sector].primaryFramework).toBeTruthy();
      expect(SECTOR_DEFINITIONS[sector].dependsOn.length).toBeGreaterThan(0);
    }
    expect(SECTOR_DEFINITIONS.government.primaryFramework).toBe('IPSAS');
    expect(SECTOR_DEFINITIONS.commercial.primaryFramework).toBe('IFRS_FOR_SMES');
  });
});
