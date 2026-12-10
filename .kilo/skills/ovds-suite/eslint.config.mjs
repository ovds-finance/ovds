// eslint.config.mjs — OVDS Monorepo Module Boundary Rules
import nx from '@nx/eslint-plugin';

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    ignores: ['**/dist', '**/node_modules', '**/generated'],
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: ['^.*/eslint(\.base)?\.config\.[cm]?js$'],
          depConstraints: [
            // 1. Applications cannot import other applications
            {
              sourceTag: 'type:app',
              onlyDependOnLibsWithTags: [
                'scope:shared',
                'scope:ui',
                'scope:domain',
                'scope:module',
                'scope:infra',
                'scope:data-access',
              ],
            },
            // 2. Frontend apps & React packages cannot import backend-only packages
            {
              sourceTag: 'platform:web',
              notDependOnLibsWithTags: ['platform:server'],
            },
            {
              sourceTag: 'platform:mobile',
              notDependOnLibsWithTags: ['platform:server'],
            },
            // 3. Backend apps & NestJS services cannot import React UI packages
            {
              sourceTag: 'platform:server',
              notDependOnLibsWithTags: ['platform:web', 'platform:mobile', 'scope:ui'],
            },
            // 4. Pure shared contracts & types must remain framework-agnostic
            {
              sourceTag: 'scope:shared',
              onlyDependOnLibsWithTags: ['scope:shared'],
            },
            // 5. Design system & tokens cannot depend on features or business logic
            {
              sourceTag: 'scope:ui',
              onlyDependOnLibsWithTags: ['scope:ui', 'scope:shared'],
            },
            // 6. Pure domain engines (tax-engine, ledger, accounting, declaration)
            //    must not depend on specific NestJS feature modules
            {
              sourceTag: 'scope:domain',
              onlyDependOnLibsWithTags: ['scope:domain', 'scope:shared', 'scope:infra'],
            },
            // 7. ModuleApps (core & app installTypes)
            {
              sourceTag: 'scope:module',
              onlyDependOnLibsWithTags: [
                'scope:module',
                'scope:domain',
                'scope:infra',
                'scope:data-access',
                'scope:shared',
              ],
            },
            // 8. Core installType modules cannot depend on optional 'app' installType modules
            {
              sourceTag: 'install:core',
              notDependOnLibsWithTags: ['install:app'],
            },
            // 9. Internal CLI & MCP tools
            {
              sourceTag: 'scope:tooling',
              onlyDependOnLibsWithTags: ['scope:tooling', 'scope:shared', 'scope:infra'],
            },
          ],
        },
      ],
    },
  },
];
