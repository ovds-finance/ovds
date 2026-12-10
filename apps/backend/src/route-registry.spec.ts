import { readFileSync, readdirSync } from 'fs';
import * as path from 'path';

import { describe, it, expect } from 'vitest';

/**
 * Guards against silent route shadowing across the whole backend.
 *
 * NestJS does NOT fail on a duplicate (method, path) registration — the second
 * handler is simply added as another Express layer, and Express is first-match-
 * wins. Whichever controller is registered first (i.e. imported first in
 * AppModule) silently serves every request, and the other handler becomes dead
 * code that still looks correct in its own file.
 *
 * This is not theoretical: `TaxModule` (VatController) and `OvdsFacadeModule`
 * (VatDeclarationController) were both mounted at `/vat` and both declared
 * `@Get('filings')`. Because TaxModule is imported first, VatController won and
 * the declaration workflow's response contract was never delivered — blanking
 * the VAT panels in the UI with no error anywhere.
 *
 * This test parses the decorator metadata statically so it catches the collision
 * without needing a database or a booted Nest application.
 */

const SRC_ROOT = path.resolve(__dirname, '..');

/** Recursively collects every `*.controller.ts` under the backend source tree. */
function findControllerFiles(rootDir: string, dir: string = rootDir): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...findControllerFiles(rootDir, full));
    } else if (entry.isFile() && entry.name.endsWith('.controller.ts')) {
      found.push(path.relative(rootDir, full));
    }
  }
  return found;
}

/** Normalises `:param` segments so `:id` and `:filingId` compare equal. */
function normalisePath(routePath: string): string {
  return routePath
    .split('/')
    .filter(Boolean)
    .map((segment) => (segment.startsWith(':') ? ':' : segment))
    .join('/');
}

interface RouteDef {
  method: string;
  path: string;
  file: string;
  handler: string;
}

/** Strips comments so decorator text inside prose is not parsed as a route. */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/** Finds all controller class definitions with their @Controller prefix. */
function findControllerClasses(source: string): Array<{ className: string; prefix: string; startIndex: number; endIndex: number }> {
  const results: Array<{ className: string; prefix: string; startIndex: number; endIndex: number }> = [];

  // Match @Controller(...) then any number of decorators/whitespace, then export class ClassName
  const controllerRegex = /@Controller\(\s*([^)]*)\)\s*(?:(?:@\w+(?:\([^)]*\))?\s*)*)(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/g;
  let match: RegExpExecArray | null;

  while ((match = controllerRegex.exec(source)) !== null) {
    const args = match[1];
    const className = match[2];
    const startIndex = match.index;

    // Find the class body (between { and matching })
    const classStart = source.indexOf('{', startIndex);
    if (classStart === -1) continue;

    let braceCount = 1;
    let endIndex = classStart + 1;
    while (endIndex < source.length && braceCount > 0) {
      if (source[endIndex] === '{') braceCount++;
      else if (source[endIndex] === '}') braceCount--;
      endIndex++;
    }

    const literals = [...args.matchAll(/'([^']*)'/g)].map((m) => m[1]);
    const prefix = literals.length === 0 ? '' : literals.join('/');

    results.push({ className, prefix, startIndex, endIndex });
  }

  return results;
}

function collectRoutes(): RouteDef[] {
  const files = findControllerFiles(SRC_ROOT);

  const routes: RouteDef[] = [];

  for (const file of files) {
    const source = stripComments(readFileSync(path.join(SRC_ROOT, file), 'utf8'));

    const controllers = findControllerClasses(source);

    for (const controller of controllers) {
      const controllerSource = source.slice(controller.startIndex, controller.endIndex);

      for (const route of readMethodRoutes(controllerSource)) {
        routes.push({
          method: route.method,
          path: normalisePath([controller.prefix, route.path].filter(Boolean).join('/')),
          file,
          handler: `${controller.className} :: ${route.handler}`,
        });
      }
    }
  }

  return routes;
}

/** Reads every `@Get|@Post|@Put|@Patch|@Delete|@All` route in the source. */
function readMethodRoutes(source: string): Array<{ method: string; path: string; handler: string }> {
  const out: Array<{ method: string; path: string; handler: string }> = [];
  const decorator = /@(Get|Post|Put|Patch|Delete|All)\(\s*([^)]*)\s*\)/g;

  let match: RegExpExecArray | null;
  while ((match = decorator.exec(source)) !== null) {
    const method = match[1].toUpperCase();
    const routePath = (/'([^']*)'/.exec(match[2]) ?? [, ''])[1];

    // Resolve the handler name that follows the decorator block.
    const after = source.slice(match.index + match[0].length);
    const handlerMatch = /^\s*(?:@[A-Za-z]+\([^)]*\)\s*)*\s*(?:public\s+|private\s+|protected\s+)?(?:async\s+)?(\w+)\s*\(/.exec(
      after,
    );
    out.push({ method, path: routePath, handler: handlerMatch?.[1] ?? '<unknown>' });
  }

  return out;
}

describe('backend route registry', () => {
  const routes = collectRoutes();

  it('discovers a meaningful number of routes', () => {
    // A silently-empty parse would make the duplicate check vacuously pass.
    expect(routes.length).toBeGreaterThan(200);
  });

  it('registers no duplicate (method, path) across the backend', () => {
    const byKey = new Map<string, RouteDef[]>();

    for (const route of routes) {
      const key = `${route.method} /${route.path}`;
      const bucket = byKey.get(key);
      if (bucket) bucket.push(route);
      else byKey.set(key, [route]);
    }

    const duplicates = [...byKey.entries()]
      .filter(([, bucket]) => bucket.length > 1)
      .map(([key, bucket]) => ({
        route: key,
        handlers: bucket.map((r) => `${r.file} :: ${r.handler}`),
      }));

    expect(
      duplicates,
      'Duplicate route registrations silently shadow each other (Express is first-match-wins):\n' +
        duplicates.map((d) => `  ${d.route}\n    ${d.handlers.join('\n    ')}`).join('\n'),
    ).toEqual([]);
  });

  it('keeps the company-scoped VAT ledger off the declaration /vat/filings path', () => {
    const declaration = routes.find(
      (r) => r.path === 'vat/filings' && r.method === 'GET' && r.file.includes('vat-declaration'),
    );
    const companyLedger = routes.find((r) => r.path === 'vat/company-filings' && r.method === 'GET');

    expect(declaration, 'VatDeclarationController must own GET /vat/filings').toBeDefined();
    expect(companyLedger, 'VatController must expose GET /vat/company-filings').toBeDefined();
  });
});