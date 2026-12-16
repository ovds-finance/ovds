Here is the complete, copy-pasteable README.md Engineering & Operations Runbook documenting the entire OVDS Enterprise workspace hygiene, Knip dependency auditing, clean reinstall workflow, compliance modules, and on-premise/cloud deployment commands for your team.

README.md

markdown
# OVDS Enterprise Platform (Nx + NestJS + React/Refine + Prisma 7)

An immutable double-entry accounting kernel and composable multi-sector ERP built for Ethiopian enterprises, NGOs, factories, construction firms, banks, and government institutions—compliant with **IFRS**, **IPSAS**, **AABE**, and **Ethiopian Ministry of Revenue (MoR / ERCA) EIMS**.

---

## 1. Architecture Overview

* **Monorepo Tooling**: Nx + `pnpm` workspaces + TypeScript + Prisma 7 + PostgreSQL 17.
* **Immutable Accounting Kernel (`libs/kernel`)**: Append-only double-entry ledger protected by SHA-256 hash chaining and PostgreSQL immutability triggers.
* **Composable Sector Plugins (`libs/iam`, `libs/kernel`)**: One company profile (`TIN`) with one primary sector (`COMMERCIAL`, `CONSTRUCTION`, `FACTORY`, `NGO`, `BANKS`, `GOV`) plus dynamically composed plugins.
* **MoR EIMS Offline Resilience (`apps/ovds-sync`)**: Local queuing (`PENDING_SYNC`), exponential backoff retry worker, and cryptographic IRN/QR verification.
* **Localization & Statutory Calendar (`libs/common`)**: Native Ethiopian Calendar (`GC ↔ EC`, Hamle 1 – Sene 30 fiscal year) and trilingual UI/CoA support (**English `en`**, **Amharic `am`**, **Tigrinya `ti`**).

---

## 2. Workspace Hygiene & Fast Reinstalls

Use the unified CLI (`pnpm ovds <command>`) or root scripts to keep dependencies clean and installations fast:

| Command | Description |
| :--- | :--- |
| `pnpm ovds audit` | Run **Knip** (`knip.json`) to detect unused dependencies, exports, and dead files. |
| `pnpm ovds clean` | Reset Nx cache, purge `node_modules` & build outputs, prune `pnpm` store, and run `pnpm install --frozen-lockfile` + `prisma generate`. |
| `pnpm ovds clean --prune-deps` | Strip unused `package.json` dependencies via Knip, update lockfile, and reinstall. |
| `pnpm ovds verify` | Run full workspace verification: Knip audit, Prisma validation, typecheck, Jest tests, and production builds. |
| `pnpm ovds status` | Inspect Docker stack health, PostgreSQL journal counts, and MoR EIMS sync queue. |

---

## 3. Local Development Quick Start

```bash
# 1. Install dependencies deterministically & generate Prisma 7 client
pnpm install --frozen-lockfile

# 2. Apply database migrations and seed Ethiopian Chart of Accounts (IFRS/IPSAS)
pnpm prisma migrate dev
pnpm prisma db seed

# 3. Start Backend API (port 3000), MoR Sync Worker (port 3002), and Frontend (port 4200)
pnpm nx run-many -t serve -p backend,ovds-sync,frontend --parallel=3
```

---

## 4. On-Premise & Air-Gapped Deployment

### Build & Export Offline Bundle (Build Machine)
```bash
pnpm ovds export-airgap 2026.12.16
# Outputs: dist/airgap/ovds-onprem-2026.12.16.tar.gz + .sha256
```

### Install on Air-Gapped Client Server
```bash
tar -xzf ovds-onprem-2026.12.16.tar.gz
cd ovds-onprem-2026.12.16
cp .env.example .env   # Configure POSTGRES_PASSWORD & LICENSE_PUBLIC_KEY
./install.sh
```

### Ed25519 Offline License Issuance (Vendor CLI)
```bash
# Generate Ed25519 signing keypair (keep ovds_private.pem offline)
pnpm ovds license-keygen

# Sign a tenant license bound to TIN, primary sector, plugins, and expiry date
pnpm ovds license-sign ovds_private.pem 0023456789 CONSTRUCTION "PAYROLL,FLEET" 2027-12-31 50
```

---

## 5. Backup, Disaster Recovery & Production Monitoring

* **Nightly Encrypted/Compressed Backup + Ledger Hash Manifest**:
  ```bash
  pnpm ovds backup
  ```
* **SHA-256 Verified Point-in-Time Restore**:
  ```bash
  pnpm ovds restore backups/postgres/ovds_ovds_enterprise_YYYYMMDD_HHMMSS.sql.gz
  ```
* **Health & Watchdog Probe (`GET /api/v1/health`)**:
  Monitors PostgreSQL latency, latest SHA-256 ledger tip, MoR EIMS `FAILED_MANUAL_REVIEW` counts, and disk usage via `scripts/ovds-watchdog.sh`.
Use code with caution.
Everything from workspace hygiene and Knip auditing to deployment, compliance modules, and documentation is now complete. Let me know if you want to start auditing your live repo output or build any new domain features.
