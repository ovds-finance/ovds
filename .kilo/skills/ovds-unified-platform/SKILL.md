---
name: ovds-unified-platform
description: Single unified platform skill — immutable OVDS accounting kernel plus composable sector plugins (Banks, Government, Factories, NGOs, Construction, Commercial) sharing one ModuleApp/plugin contract, Decimal double-entry invariants, IFRS/IFRS-for-SMEs/IPSAS/AABE-MoR packs, RBAC/zones, and Nx boundaries. Use for any OVDS accounting, ledger, sector, compliance, or multi-tenant feature work.
---

# OVDS Unified Platform (canonical skill)

The full normative specification lives in `docs/all skill.md` at the
workspace root. This loader exists so agents load one skill instead of the
former per-topic catalogue. Read `AGENTS.md` first (repo hard rules win on
conflict), then the sections below.

## Load order

1. Kernel: `docs/all skill.md` §1–§4 (OS model, ModuleApp/`@ovds/core`
   lifecycle, tenancy/RBAC/zones, immutable balanced ledger, plugin contract).
2. Sector plugin for the task: §5.1 Banks · §5.2 Government · §5.3 Factories ·
   §5.4 NGOs · §5.5 Construction · §5.6 Commercial (reference sector).
3. Compliance pack(s): §6 (`ifrs-full`, `ifrs-smes`, `ipsas`, `isa-audit`,
   `aabe-listed`, `mor-vat-etax`, `iso20022-payments`, `ubl21-einvoice`).
4. Stack rules as touched: backend §7, frontend §8, mobile/offline §9,
   integrations §10, Nx boundaries §11, security §12.
5. Finish with §14 verification and the §15 agent protocol.

## Non-negotiables (summary — spec §2.3 governs)

- Zero floating-point money: Prisma `Decimal(19,4)` / rates `(19,6)` + `decimal.js`.
- Balanced, append-only ledger; corrections by reversal/credit note only.
- Reports derive from `LedgerLine`, never from Document/Transaction sums.
- Tenant (`companyId`) from authenticated context only; never client-supplied.
- Sectors are plugins (factory-registered `ModuleApp`s): chart seed, posting
  rules, statement mapping, compliance packs, nav/routes — never kernel forks.
- DB reality: this repo is Prisma/MySQL (`AGENTS.md`); PostgreSQL in older
  prompts is a portability target requiring a migration project (§0 of spec).

Absorption map (every former domain skill → spec section): spec §16.
Workflow skills (EGM, Replica, JetBrains, Prisma reference) remain process
tooling and never override the kernel spec.
