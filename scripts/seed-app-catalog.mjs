#!/usr/bin/env node
/**
 * Seed/reconcile the frontend App Store catalog into backend `App` rows.
 *
 * The frontend catalog (`apps/frontend/src/pages/AppStore.tsx` CATALOG_APPS)
 * is presentation-only: tier labels (Free/Pro/Enterprise), no backend rows.
 * This script upserts one `App` row per catalog entry via
 * POST /appstore/apps (platform super-admin only — App rows are global),
 * keyed by slug (= catalog id), so the
 * merge-by-slug in GET /appstore/apps picks up prices and the module
 * checkout endpoints (POST /payments/chapa|telebirr/module-checkout) can
 * resolve paid apps by slug.
 *
 * Keep MANIFEST in sync with CATALOG_APPS ids when apps are added/renamed.
 *
 * Usage:
 *   node scripts/seed-app-catalog.mjs                 # dry run (prints plan)
 *   OVDS_TOKEN=<admin-jwt> node scripts/seed-app-catalog.mjs --apply
 *   ... --apply --pro-price 2500 --enterprise-price 9000
 *
 * Env: OVDS_API_URL (default http://localhost:4000/api), OVDS_TOKEN.
 * Prices are ETB placeholders (App.price is a Decimal; isFree = price 0).
 */
import { parseArgs } from 'node:util';

const { values: flags } = parseArgs({
  options: {
    apply: { type: 'boolean', default: false },
    'pro-price': { type: 'string', default: '1500' },
    'enterprise-price': { type: 'string', default: '5000' },
  },
  strict: false,
});

const API_URL = (process.env.OVDS_API_URL || 'http://localhost:4000/api').replace(/\/$/, '');
const TOKEN = process.env.OVDS_TOKEN || '';

// [slug, name, category, tier, version, developer] — mirrors CATALOG_APPS.
const MANIFEST = [
  ['2fa', '2FA — Two-Factor Authentication', 'Security', 'Free', '2.0.0', 'OVDS Security'],
  ['address-finder', 'Address Finder', 'Utility', 'Free', '1.5.0', 'OVDS Labs'],
  ['calendar', 'Calendar', 'Productivity', 'Free', '1.2.0', 'OVDS Labs'],
  ['live-currency', 'Live Currency', 'ovds', 'Free', '1.3.0', 'OVDS Labs'],
  ['telebirr-pay', 'Telebirr Payment Gateway', 'Payments', 'Free', '2.1.0', 'Ethio Telecom'],
  ['cbe-reconcile', 'CBE Bank Reconciliation', 'Accounting', 'Free', '1.4.2', 'OVDS Labs'],
  ['erca-etax', 'ERCA eTax Connector', 'Tax & Compliance', 'Pro', '3.0.1', 'ERCA Digital'],
  ['payroll-pit', 'Advanced PIT Calculator', 'HR & Payroll', 'Free', '2.0.0', 'OVDS Labs'],
  ['ifrs-reporter', 'IFRS Financial Reporter', 'Reports & Analytics', 'Pro', '1.2.0', 'OVDS Labs'],
  ['drrf-auto', 'DRRF Auto-Generator', 'Tax & Compliance', 'Free', '1.1.0', 'OVDS Labs'],
  ['biometric-zktech', 'ZKTeco Biometric Bridge', 'HR & Payroll', 'Enterprise', '1.0.3', 'ZKTeco Ethiopia'],
  ['slack-alerts', 'Slack Alerts', 'Communication', 'Free', '1.3.0', 'OVDS Labs'],
  ['inventory-reorder', 'Smart Inventory Reorder', 'Inventory', 'Pro', '1.0.1', 'OVDS Labs'],
  ['crm-whatsapp', 'WhatsApp CRM Bridge', 'CRM', 'Pro', '2.0.0', 'OVDS Labs'],
  ['ocr-bank', 'Bank Statement OCR', 'Accounting', 'Pro', '1.2.0', 'OVDS Labs'],
  ['multi-currency', 'Multi-Currency Manager', 'ovds', 'Pro', '1.0.0', 'OVDS Labs'],
  ['theme-dark-pro', 'Dark Pro Theme', 'UI Themes', 'Free', '2.1.0', 'OVDS Design'],
  ['theme-compact', 'Compact Grid Theme', 'UI Themes', 'Free', '1.3.0', 'OVDS Design'],
  ['theme-brand-kit', 'Brand Kit Module', 'UI Themes', 'Pro', '1.0.2', 'OVDS Design'],
  ['open-source-sdk', 'Developer SDK & Module Starter', 'UI Themes', 'Free', '3.0.0', 'OVDS Open Source'],
];

const TIER_PRICE = {
  Free: { isFree: true, price: 0 },
  Pro: { isFree: false, price: Number(flags['pro-price']) },
  Enterprise: { isFree: false, price: Number(flags['enterprise-price']) },
};

async function main() {
  const rows = MANIFEST.map(([slug, name, category, tier, version, developer]) => ({
    slug,
    name,
    category,
    tier,
    version,
    developer,
    ...TIER_PRICE[tier],
  }));

  console.log(`App catalog seed — API ${API_URL}`);
  console.log(`Mode: ${flags.apply ? 'APPLY (upserts)' : 'dry-run (pass --apply to write)'}\n`);
  for (const r of rows) {
    console.log(`  ${r.slug.padEnd(20)} ${r.tier.padEnd(10)} ETB ${String(r.price).padStart(6)}  v${r.version}  ${r.name}`);
  }

  if (!flags.apply) {
    console.log(`\nDry run: ${rows.length} apps would be upserted. Re-run with --apply and OVDS_TOKEN set.`);
    return;
  }
  if (!TOKEN) {
    console.error('\nOVDS_TOKEN (platform super-admin JWT) is required for --apply.');
    process.exit(1);
  }

  let ok = 0;
  let failed = 0;
  for (const r of rows) {
    try {
      const res = await fetch(`${API_URL}/appstore/apps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
        body: JSON.stringify(r),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) {
        failed++;
        console.error(`✗ ${r.slug}: HTTP ${res.status} ${body.message || ''}`.trim());
      } else {
        ok++;
        console.log(`✓ ${r.slug}`);
      }
    } catch (e) {
      failed++;
      console.error(`✗ ${r.slug}: ${e.message}`);
    }
  }
  console.log(`\nDone: ${ok} upserted, ${failed} failed.`);
  if (failed) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
