-- ============================================================================
-- 20261209000001_add_companyuser_and_company_active.sql
--
-- G1 (CompanyUser membership) + G4 (Company.isActive) migration artifacts
-- for docs/COMPANIES-MODULES.md. Applied to local `usc` DB 2026-12-09 and
-- recorded as Prisma migration 20261209000001 (prisma/migrations/). DDL uses
-- IF NOT EXISTS guards (MariaDB) so partial/out-of-band applies re-run safely.
--
-- Deploy order (see gap doc G1/G4):
--   1. Add the Prisma models/fields from the doc snippets to ALL schema
--      variants (schema.prisma, schema.mysql.prisma,
--      schema.postgresql.prisma, schema.sqlite.prisma, schema.base.prisma).
--   2. Regenerate the Prisma client.
--   3. Apply this SQL (MySQL/MariaDB shown; dialect notes at the bottom).
--   4. Ship the code switch (interceptor/JWT membership resolution,
--      CompaniesController enable/disable/bulk endpoints).
--
-- IMPORTANT: do not regenerate the client or deploy code that selects
-- `isActive` / `company_user` before this SQL has run — Prisma selects
-- all scalar fields on unfiltered queries and would fail at runtime.
-- ============================================================================

-- ── G4: Company enable/disable flag ─────────────────────────────────────────
ALTER TABLE `company`
  ADD COLUMN IF NOT EXISTS `isActive` BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS `disabledAt` DATETIME(3) NULL;

-- ── G1: Multi-company membership ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `company_user` (
  `userId`    VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `role`      VARCHAR(50)  NOT NULL DEFAULT 'EMPLOYEE',
  `createdAt` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`userId`, `companyId`),
  INDEX `company_user_companyId_idx` (`companyId`),
  CONSTRAINT `company_user_userId_fkey`
    FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `company_user_companyId_fkey`
    FOREIGN KEY (`companyId`) REFERENCES `company` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Backfill: one membership per existing single-company user.
-- `role` is copied from the user's current (global) role; refine per-company
-- afterwards via Settings → Users & Access.
INSERT IGNORE INTO `company_user` (`userId`, `companyId`, `role`, `createdAt`)
SELECT `id`, `companyId`, COALESCE(`role`, 'EMPLOYEE'), `createdAt`
FROM `user`
WHERE `companyId` IS NOT NULL;

-- ── Dialect notes ───────────────────────────────────────────────────────────
-- PostgreSQL:  BOOLEAN NOT NULL DEFAULT TRUE; TIMESTAMP(3) for disabledAt;
--              INSERT ... ON CONFLICT (userId, companyId) DO NOTHING.
-- SQLite:      BOOLEAN NOT NULL DEFAULT 1; DATETIME for disabledAt;
--              INSERT OR IGNORE ...; FK enforcement needs PRAGMA foreign_keys=ON.
-- Rollback:    DROP TABLE `company_user`;
--              ALTER TABLE `company` DROP COLUMN `isActive`, DROP COLUMN `disabledAt`;
