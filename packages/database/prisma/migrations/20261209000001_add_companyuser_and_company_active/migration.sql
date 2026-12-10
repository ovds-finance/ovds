-- 20261209000001_add_companyuser_and_company_active
-- G1 (CompanyUser membership) + G4 (Company.isActive) — canonical migration
-- record. Mirror source: packages/database/migrations/20261209000001_add_companyuser_and_company_active.sql
-- Local `usc` DB already had company.isActive (tinyint(1) DEFAULT 1) via db push,
-- so it was applied with ADD COLUMN IF NOT EXISTS guards and recorded via
-- `prisma migrate resolve --applied`.

-- ── G4: Company enable/disable flag ─────────────────────────────────────────
-- IF NOT EXISTS guards (MariaDB runtime): safe to re-run after a partial or
-- out-of-band apply (MySQL 8 lacks ADD COLUMN IF NOT EXISTS — see artifact).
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
INSERT IGNORE INTO `company_user` (`userId`, `companyId`, `role`, `createdAt`)
SELECT `id`, `companyId`, COALESCE(`role`, 'EMPLOYEE'), `createdAt`
FROM `user`
WHERE `companyId` IS NOT NULL;
