const path = require('path');
const { defineConfig } = require('prisma/config');

// Prisma 7 config for svc-core-ledger (mirrors packages/database/prisma.config.cjs).
// URL comes from the environment (DATABASE_URL or PRISMA_DATABASE_URL); client
// generation/validation must not hard-fail on a machine without a database, so a
// missing URL only falls back to a documented local placeholder for generate.
// migrate/push against a real database require DATABASE_URL to be set explicitly.
const datasourceUrl =
  process.env.DATABASE_URL ??
  process.env.PRISMA_DATABASE_URL ??
  'postgresql://ledger:ledger@localhost:5432/ovds_ledger_core?schema=public';

module.exports = defineConfig({
  schema: path.join(__dirname, 'prisma', 'schema.prisma'),
  migrations: {
    path: path.join(__dirname, 'prisma', 'migrations'),
  },
  datasource: {
    url: datasourceUrl,
  },
});
