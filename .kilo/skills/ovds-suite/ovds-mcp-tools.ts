/**
 * OVDS MCP Server (`packages/ovds-mcp`) — Domain-Aware AI Tool Definitions
 *
 * Exposes safe, structured workspace inspection and scaffolding tools to AI coding
 * agents so they never need to load the entire ~11.2k-line Prisma schema into context
 * or guess Nx module boundaries.
 */

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { z } from 'zod';

const execFileAsync = promisify(execFile);
const WORKSPACE_ROOT = process.env.OVDS_WORKSPACE_ROOT || process.cwd();
const SCHEMA_PATH = path.join(WORKSPACE_ROOT, 'packages/database/prisma/schema.prisma');

// ---------------------------------------------------------------------------
// 1. Prisma Schema Model & Enum Slicer (avoids loading 11.2k lines at once)
// ---------------------------------------------------------------------------

export const inspectPrismaModelInput = z.object({
  query: z
    .string()
    .min(2)
    .describe('Model, enum, or field name to search in packages/database/prisma/schema.prisma'),
  includeRelations: z
    .boolean()
    .default(true)
    .describe('Include referenced models and enums in the returned slice'),
});

export async function inspectPrismaModel(
  rawInput: z.infer<typeof inspectPrismaModelInput>,
) {
  const { query, includeRelations } = inspectPrismaModelInput.parse(rawInput);
  const schema = await fs.readFile(SCHEMA_PATH, 'utf8');

  const blockRegex = /^(model|enum|type)\s+(\w+)\s*\{[\s\S]*?^\}/gm;
  const blocks = new Map<string, { kind: string; name: string; body: string }>();

  for (const match of schema.matchAll(blockRegex)) {
    const [, kind, name] = match;
    blocks.set(name, { kind, name, body: match[0] });
  }

  const lowerQuery = query.toLowerCase();
  const primaryMatches = [...blocks.values()].filter(
    (b) =>
      b.name.toLowerCase().includes(lowerQuery) ||
      b.body.toLowerCase().includes(lowerQuery),
  );

  const selected = new Map<string, string>();
  for (const block of primaryMatches.slice(0, 8)) {
    selected.set(block.name, block.body);
    if (includeRelations) {
      for (const [candidateName, candidateBlock] of blocks.entries()) {
        if (
          candidateName !== block.name &&
          new RegExp(`\\b${candidateName}\\b`).test(block.body)
        ) {
          selected.set(candidateName, candidateBlock.body);
        }
      }
    }
  }

  return {
    matchedBlocks: primaryMatches.map((m) => m.name),
    returnedCount: selected.size,
    sdl: [...selected.values()].join('\n\n'),
  };
}

// ---------------------------------------------------------------------------
// 2. Nx ModuleApp & Boundary Lookup
// ---------------------------------------------------------------------------

export const inspectModuleAppInput = z.object({
  moduleName: z
    .string()
    .optional()
    .describe('Specific ModuleApp name in packages/modules/ (omit to list all 17)'),
});

export async function inspectModuleApp(
  rawInput: z.infer<typeof inspectModuleAppInput>,
) {
  const { moduleName } = inspectModuleAppInput.parse(rawInput);
  const modulesDir = path.join(WORKSPACE_ROOT, 'packages/modules');
  const entries = await fs.readdir(modulesDir, { withFileTypes: true });
  const moduleNames = entries.filter((e) => e.isDirectory()).map((e) => e.name);

  const targetNames = moduleName ? moduleNames.filter((n) => n === moduleName) : moduleNames;

  const details = await Promise.all(
    targetNames.map(async (name) => {
      const projectJsonPath = path.join(modulesDir, name, 'project.json');
      try {
        const raw = await fs.readFile(projectJsonPath, 'utf8');
        const parsed = JSON.parse(raw);
        const installTag = (parsed.tags || []).find((t: string) => t.startsWith('install:'));
        return {
          name,
          installType: installTag ? installTag.replace('install:', '') : 'unknown',
          tags: parsed.tags || [],
          sourceRoot: parsed.sourceRoot,
        };
      } catch {
        return { name, installType: 'unknown', tags: [], sourceRoot: `packages/modules/${name}/src` };
      }
    }),
  );

  return {
    totalModules: moduleNames.length,
    modules: details,
  };
}

// ---------------------------------------------------------------------------
// 3. Ethiopian Tax & Ledger Rule Verification Helper
// ---------------------------------------------------------------------------

export const verifyDomainRulesInput = z.object({
  taxType: z.enum(['VAT', 'WHT', 'TOT', 'PIT', 'BIT', 'DRRF']),
  portalContext: z.enum([
    'frontend',
    'portal',
    'ovds-mor',
    'bank',
    'external-auditor',
    'developer',
    'pos-pwa',
  ]),
});

export function getDomainGuardrails(rawInput: z.infer<typeof verifyDomainRulesInput>) {
  const { taxType, portalContext } = verifyDomainRulesInput.parse(rawInput);

  const taxMetadata: Record<string, { package: string; moduleApp: string; notes: string }> = {
    VAT: {
      package: '@ovds/tax-engine + @ovds/declaration',
      moduleApp: 'packages/modules/sales | purchases | ovds',
      notes: 'Compute strictly in @ovds/tax-engine using integer cents / Decimal(19,4); post journal via LedgerEngineService.',
    },
    WHT: {
      package: '@ovds/tax-engine',
      moduleApp: 'packages/modules/purchases | ovds',
      notes: 'Generate withholding receipt reference and bind supplier TIN before ledger posting.',
    },
    TOT: {
      package: '@ovds/tax-engine',
      moduleApp: 'packages/modules/sales | ovds',
      notes: 'Applicable only to non-VAT-registered turnover tiers configured in tenant tax profile.',
    },
    PIT: {
      package: '@ovds/tax-engine',
      moduleApp: 'packages/modules/hr',
      notes: 'Progressive bracket calculation isolated in @ovds/tax-engine; payroll journals post to @ovds/ledger.',
    },
    BIT: {
      package: '@ovds/tax-engine + @ovds/accounting',
      moduleApp: 'packages/modules/accounting | reports',
      notes: 'Derived from reconciled double-entry trial balance and depreciation/CAPEX adjustments.',
    },
    DRRF: {
      package: '@ovds/tax-engine',
      moduleApp: 'packages/modules/ovds | compliance',
      notes: 'Digital receipt reporting fee; must include signed fiscal hash for pos-pwa reconciliation.',
    },
  };

  return {
    taxType,
    portalContext,
    guardrails: taxMetadata[taxType],
    mandatoryChecks: [
      'Never import @ovds/tax-engine or @ovds/ledger directly into React/React Native apps.',
      'Validate payloads with @ovds/contracts Zod schemas at API and portal boundaries.',
      'Ensure double-entry journal lines sum to exact zero before committing.',
    ],
  };
}

// ---------------------------------------------------------------------------
// 4. Safe Contract & Tag Verification Runner
// ---------------------------------------------------------------------------

export async function runBoundaryVerification() {
  const { stdout } = await execFileAsync('node', ['tools/scripts/sync-nx-tags.mjs', '--check'], {
    cwd: WORKSPACE_ROOT,
  });
  return { status: 'ok', output: stdout.trim() };
}
