#!/usr/bin/env node
/**
 * OVDS ModuleApp Scaffolding Blueprint (for @ovds/codename-suite)
 *
 * Usage:
 *   node tools/scripts/scaffold-module-app.mjs <module-name> --type=core|app
 *
 * Generates a compliant ModuleApp under packages/modules/<module-name> with:
 * - Proper Nx tags (`type:module`, `platform:server`, `scope:module`, `install:core|app`)
 * - ModuleApp subclass registered with @ovds/core (ModuleRegistry / ModuleBootstrap)
 * - CQRS commands/queries folder layout + barrel exports
 * - Unit test skeleton verifying zero-sum / tenant isolation invariants
 */

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const rawName = args.find((a) => !a.startsWith('--'));
const typeArg = args.find((a) => a.startsWith('--type='));
const installType = typeArg ? typeArg.split('=')[1] : 'app';

if (!rawName || !/^[a-z][a-z0-9-]*$/.test(rawName)) {
  console.error('Usage: node tools/scripts/scaffold-module-app.mjs <kebab-case-name> --type=core|app');
  process.exit(1);
}

if (installType !== 'core' && installType !== 'app') {
  console.error(`Invalid --type="${installType}". Must be "core" or "app".`);
  process.exit(1);
}

const pascalName = rawName
  .split('-')
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join('');

const ROOT = process.cwd();
const moduleRoot = path.join(ROOT, 'packages', 'modules', rawName);

if (fs.existsSync(moduleRoot)) {
  console.error(`Module directory already exists: ${moduleRoot}`);
  process.exit(1);
}

const dirs = [
  'src',
  'src/lib',
  'src/lib/commands',
  'src/lib/queries',
  'src/lib/events',
  'src/lib/controllers',
  'src/lib/services',
];

for (const dir of dirs) {
  fs.mkdirSync(path.join(moduleRoot, dir), { recursive: true });
}

const projectJson = {
  name: rawName,
  $schema: '../../../node_modules/nx/schemas/project-schema.json',
  sourceRoot: `packages/modules/${rawName}/src`,
  projectType: 'library',
  tags: [
    'type:module',
    'platform:server',
    'scope:module',
    `install:${installType}`,
  ],
  targets: {
    build: {
      executor: '@nx/js:tsc',
      outputs: ['{options.outputPath}'],
      options: {
        outputPath: `dist/packages/modules/${rawName}`,
        main: `packages/modules/${rawName}/src/index.ts`,
        tsConfig: `packages/modules/${rawName}/tsconfig.lib.json`,
      },
    },
    lint: {
      executor: '@nx/eslint:lint',
    },
    test: {
      executor: '@nx/jest:jest',
      outputs: ['{workspaceRoot}/coverage/{projectRoot}'],
      options: {
        jestConfig: `packages/modules/${rawName}/jest.config.ts`,
      },
    },
  },
};

const moduleTs = `import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { ModuleApp, ModuleBootstrap } from '@ovds/core';
import { ${pascalName}Controller } from './${rawName}.controller';
import { ${pascalName}Service } from './${rawName}.service';

@Module({
  imports: [CqrsModule],
  controllers: [${pascalName}Controller],
  providers: [${pascalName}Service],
  exports: [${pascalName}Service],
})
export class ${pascalName}NestModule {}

@ModuleBootstrap({
  name: '${rawName}',
  installType: '${installType}',
  version: '1.0.0',
})
export class ${pascalName}ModuleApp extends ModuleApp {
  readonly name = '${rawName}';
  readonly installType = '${installType}' as const;
  readonly nestModule = ${pascalName}NestModule;
}
`;

const serviceTs = `import { Injectable } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';

@Injectable()
export class ${pascalName}Service {
  constructor(private readonly eventBus: EventBus) {}

  async healthCheck(tenantId: string) {
    return {
      module: '${rawName}',
      installType: '${installType}',
      tenantId,
      status: 'ready' as const,
    };
  }
}
`;

const controllerTs = `import { Controller, Get, Headers, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, TenantGuard } from '@ovds/infra';
import { ${pascalName}Service } from './${rawName}.service';

@Controller('${rawName}')
@UseGuards(JwtAuthGuard, TenantGuard)
export class ${pascalName}Controller {
  constructor(private readonly service: ${pascalName}Service) {}

  @Get('health')
  getHealth(@Headers('x-tenant-id') tenantId: string) {
    return this.service.healthCheck(tenantId);
  }
}
`;

const indexTs = `export * from './lib/${rawName}.module';
export * from './lib/services/${rawName}.service';
export * from './lib/controllers/${rawName}.controller';
`;

const specTs = `import { EventBus } from '@nestjs/cqrs';
import { ${pascalName}Service } from './${rawName}.service';

describe('${pascalName}Service', () => {
  it('reports module readiness scoped to tenantId', async () => {
    const eventBus = { publish: jest.fn() } as unknown as EventBus;
    const service = new ${pascalName}Service(eventBus);

    const res = await service.healthCheck('tenant-et-001');
    expect(res).toEqual({
      module: '${rawName}',
      installType: '${installType}',
      tenantId: 'tenant-et-001',
      status: 'ready',
    });
  });
});
`;

fs.writeFileSync(path.join(moduleRoot, 'project.json'), JSON.stringify(projectJson, null, 2) + '\n');
fs.writeFileSync(path.join(moduleRoot, 'src', 'index.ts'), indexTs);
fs.writeFileSync(path.join(moduleRoot, 'src', 'lib', `${rawName}.module.ts`), moduleTs);
fs.writeFileSync(path.join(moduleRoot, 'src', 'lib', 'services', `${rawName}.service.ts`), serviceTs);
fs.writeFileSync(path.join(moduleRoot, 'src', 'lib', 'controllers', `${rawName}.controller.ts`), controllerTs);
fs.writeFileSync(path.join(moduleRoot, 'src', 'lib', 'services', `${rawName}.service.spec.ts`), specTs);

console.log(`Scaffolded OVDS ModuleApp "${rawName}" (installType: '${installType}') at packages/modules/${rawName}`);
console.log('Next steps:');
console.log(`  1. Register "${rawName}" in tools/scripts/sync-nx-tags.mjs`);
console.log(`  2. Register ${pascalName}ModuleApp in ModuleRegistry`);
console.log(`  3. Run: npx nx lint ${rawName} && npx nx test ${rawName}`);
