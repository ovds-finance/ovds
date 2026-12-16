import { readFileSync, readdirSync, existsSync } from 'fs';
import * as path from 'path';

import { describe, it, expect } from 'vitest';

/**
 * CI ratchet for resolved audit invariants (AGENTS.md §1, §5). Static source
 * scans so a regression fails fast without a database or a booted app:
 *
 *  1. Throttling: rate limits MUST go through `@Throttle(...)` from
 *     apps/backend/src/common/throttle.decorator.ts (which delegates to
 *     @nestjs/throttler v6). A hand-rolled
 *     `SetMetadata('throttle_options', ...)` is silently inert and falls
 *     back to the global default — never reintroduce it.
 *  2. VAT ownership: VatController owns all `tax/vat/*` routes;
 *     TaxController must not duplicate them under a `vat/` prefix.
 *  3. Install: `POST /install/setup` creates the first SUPERADMIN and is
 *     gated by INSTALL_SECRET (mandatory in production/staging) — the
 *     secret check must happen before any user creation.
 */

const BACKEND_SRC = path.resolve(__dirname, '../../../backend/src');

function findTsFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...findTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      found.push(full);
    }
  }
  return found;
}

describe('CI ratchet — backend audit invariants', () => {
  it('no hand-rolled throttle_options metadata anywhere in the backend', () => {
    const offenders: string[] = [];

    for (const file of findTsFiles(BACKEND_SRC)) {
      const source = readFileSync(file, 'utf8');
      if (/SetMetadata\(\s*['"]throttle_options['"]/.test(source)) {
        offenders.push(path.relative(BACKEND_SRC, file));
      }
    }

    expect(
      offenders,
      'Hand-rolled throttle_options metadata is silently inert; use @Throttle from common/throttle.decorator.ts:\n' +
        offenders.map((f) => `  ${f}`).join('\n'),
    ).toEqual([]);
  });

  it('the canonical throttle decorator delegates to @nestjs/throttler', () => {
    const decoratorPath = path.join(BACKEND_SRC, 'common', 'throttle.decorator.ts');
    expect(existsSync(decoratorPath)).toBe(true);

    const source = readFileSync(decoratorPath, 'utf8');
    expect(source).toMatch(/@nestjs\/throttler/);
    expect(source).toMatch(/export (const|function) Throttle/);
  });

  it('TaxController declares no vat/-prefixed routes (VatController owns tax/vat/*)', () => {
    const taxController = readFileSync(path.join(BACKEND_SRC, 'tax', 'tax.controller.ts'), 'utf8');
    expect(taxController).not.toMatch(/@(Get|Post|Put|Patch|Delete)\(\s*['"]vat\//);
  });

  it('a VatController owns the vat route prefix under the tax module', () => {
    const taxDir = path.join(BACKEND_SRC, 'tax');
    const owners = findTsFiles(taxDir)
      .filter((file) => file.endsWith('.controller.ts'))
      .filter((file) => /class\s+\w*Vat\w*Controller/.test(readFileSync(file, 'utf8')))
      .map((file) => path.relative(BACKEND_SRC, file));

    expect(owners.length, 'expected a *Vat*Controller under src/tax').toBeGreaterThan(0);

    const declaresVatPrefix = owners.some((file) =>
      /@Controller\([^)]*['"][^'"]*vat[^'"]*['"]/.test(readFileSync(path.join(BACKEND_SRC, file), 'utf8')),
    );
    expect(declaresVatPrefix).toBe(true);
  });

  it('POST /install/setup exists, is JWT-free, and is wired into AppModule', () => {
    const controller = readFileSync(
      path.join(BACKEND_SRC, 'install', 'install.controller.ts'),
      'utf8',
    );
    expect(controller).toMatch(/@Controller\(\s*['"]install['"]\s*\)/);
    expect(controller).toMatch(/@Post\(\s*['"]setup['"]\s*\)/);
    // Pre-install there are no users, so no JWT guard may block setup;
    // the INSTALL_SECRET check in the service is the gate instead.
    expect(controller).not.toMatch(/JwtAuthGuard/);

    const appModule = readFileSync(path.join(BACKEND_SRC, 'app.module.ts'), 'utf8');
    expect(appModule).toMatch(/InstallModule/);
  });

  it('InstallService requires INSTALL_SECRET in production/staging and compares it timing-safe', () => {
    const service = readFileSync(
      path.join(BACKEND_SRC, 'install', 'install.service.ts'),
      'utf8',
    );
    expect(service).toMatch(/INSTALL_SECRET/);
    expect(service).toMatch(/INSTALL_SECRET_FILE/);
    expect(service).toMatch(/production/);
    expect(service).toMatch(/ServiceUnavailableException/);
    expect(service).toMatch(/timingSafeEqual/);
    expect(service).toMatch(/SUPERADMIN/);

    // The secret gate must run before the super-admin creation path.
    const gate = service.indexOf('assertAuthorized(providedSecret)');
    const create = service.indexOf("role: 'SUPERADMIN'");
    expect(gate).toBeGreaterThan(0);
    expect(create).toBeGreaterThan(gate);
  });
});
