import { readFileSync } from 'fs';
import * as path from 'path';

import { describe, it, expect } from 'vitest';

/**
 * Endpoint-path ratchet for the mobile client (AGENTS.md §1 RBAC & tenancy,
 * §5). Mobile has no source in this checkout and reaches the backend via
 * the TOT deep link `ovds://tot/filing`, which resolves to these routes:
 *
 *   GET  /tax/tot/filings
 *   POST /tax/tot/filings
 *   POST /tax/tot/filings/:id/submit
 *
 * If any of these decorators moves or is renamed, the mobile filing flow
 * breaks silently — this suite pins the paths to TaxController.
 */

const TAX_CONTROLLER = path.resolve(__dirname, '../../../../backend/src/tax/tax.controller.ts');
const source = readFileSync(TAX_CONTROLLER, 'utf8');

describe('mobile TOT endpoint paths', () => {
  it('TaxController is mounted at the tax prefix', () => {
    expect(source).toMatch(/@Controller\(\s*['"]tax['"]\s*\)/);
  });

  it('exposes GET /tax/tot/filings', () => {
    expect(source).toMatch(/@Get\(\s*['"]tot\/filings['"]\s*\)/);
  });

  it('exposes POST /tax/tot/filings', () => {
    expect(source).toMatch(/@Post\(\s*['"]tot\/filings['"]\s*\)/);
  });

  it('exposes POST /tax/tot/filings/:id/submit', () => {
    expect(source).toMatch(/@Post\(\s*['"]tot\/filings\/:id\/submit['"]\s*\)/);
  });
});
