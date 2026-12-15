import { readFileSync } from 'fs';
import * as path from 'path';

import { describe, it, expect } from 'vitest';

/**
 * Regression guard for the 2026-12-14 login outage: the backend crashed at
 * boot with UnknownDependenciesException because LedgerObserverService
 * injects SectorConfigurationService, which LedgerModule could not resolve
 * (CoreModule was not imported), and SectorConfigurationService itself
 * injects SectorRuleRegistry, which CoreModule did not provide. With the
 * API down, Vite's /api proxy returned 500 and login was impossible.
 *
 * Like route-registry.spec.ts, this parses module source statically so it
 * catches the wiring break without importing the whole application graph
 * (which Vitest cannot resolve in this repo) or needing a database.
 */
const SRC_ROOT = path.resolve(__dirname, '..');

const read = (rel: string) => readFileSync(path.join(SRC_ROOT, rel), 'utf8');

const ledgerModule = read('ledger/ledger.module.ts');
const coreModule = read('core/core.module.ts');
const observer = read('ledger/ledger-observer.service.ts');

describe('Ledger/Core DI wiring (boot regression)', () => {
  it('LedgerObserverService injects SectorConfigurationService', () => {
    expect(observer).toMatch(/sectorConfig:\s*SectorConfigurationService/);
  });

  it('LedgerModule imports CoreModule so SectorConfigurationService resolves', () => {
    expect(ledgerModule).toMatch(/from\s+['"]\.\.\/core\/core\.module['"]/);
    expect(ledgerModule).toMatch(/imports:\s*\[[^\]]*(forwardRef\(\(\)\s*=>\s*CoreModule\)|CoreModule)/s);
  });

  it('CoreModule provides SectorRuleRegistry as the getInstance() singleton', () => {
    expect(coreModule).toMatch(/\{[^}]*provide:\s*SectorRuleRegistry[^}]*useFactory:\s*\(\)\s*=>\s*SectorRuleRegistry\.getInstance\(\)/s);
  });

  it('CoreModule exports SectorConfigurationService and SectorRuleRegistry', () => {
    const exportsBlock = coreModule.match(/exports:\s*\[([\s\S]*?)\]/)?.[1] ?? '';
    expect(exportsBlock).toContain('SectorConfigurationService');
    expect(exportsBlock).toContain('SectorRuleRegistry');
  });
});
