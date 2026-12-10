#!/usr/bin/env node
/**
 * Seed sector templates and dynamic form schemas
 * Run with: node scripts/prisma-run.mjs ../../.env scripts/seed-sectors.mjs
 */
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'fs';
import { execFileSync } from 'child_process';
import { resolve, dirname, delimiter } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPkg   = resolve(__dirname, '..');          // packages/database/
const root    = resolve(dbPkg, '../..');           // monorepo root

// Load env
const envPath = resolve(root, '.env');
const envVars = {};
readFileSync(envPath, 'utf8').split('\n').forEach(line => {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return;
  const eqIdx = trimmed.indexOf('=');
  if (eqIdx === -1) return;
  const key = trimmed.slice(0, eqIdx).trim();
  const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
  if (!key) return;
  envVars[key] = val;
  process.env[key] = val;
});

// Write temp .env to packages/database/
const localEnvPath = resolve(dbPkg, '.env');
writeFileSync(
  localEnvPath,
  Object.entries(envVars).map(([k, v]) => `${k}=${v}`).join('\n') + '\n',
  'utf8'
);

// Import Prisma Client
import { PrismaClient } from '@prisma/client';

// We need to use a driver adapter for Prisma 7
import { PrismaMySQL } from '@prisma/adapter-mysql';
import mysql from 'mysql2/promise';

// Parse database URL
const dbUrl = process.env.DATABASE_URL || process.env.PRISMA_DATABASE_URL;
const url = new URL(dbUrl);
const connection = await mysql.createConnection({
  host: url.hostname,
  port: parseInt(url.port || '3306'),
  user: url.username,
  password: url.password,
  database: url.pathname.slice(1),
});

const adapter = new PrismaMySQL(connection);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding sector templates...');
  
  // Import services dynamically
  const { SectorConfigurationService } = await import('../../../apps/backend/dist/core/sector-configuration.service.js');
  const { DynamicFormEngineService } = await import('../../../apps/backend/dist/core/dynamic-form-engine.service.js');
  
  const sectorConfig = new SectorConfigurationService(prisma, null, null, null);
  await sectorConfig.seedDefaultSectorTemplates();
  console.log('✓ Sector templates seeded');

  console.log('Seeding default form schemas...');
  const formEngine = new DynamicFormEngineService(prisma);
  await formEngine.seedDefaultFormSchemas();
  console.log('✓ Default form schemas seeded');

  console.log('\nAll seed data applied successfully!');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    try { unlinkSync(localEnvPath); } catch { /* ignore */ }
  });