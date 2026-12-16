-- Create the otp_code table.
--
-- History repair: the table was originally created outside Prisma
-- migrations (db push / manual DDL), so no migration created it and
-- 20261210000001_otp_code_hash_and_attempts (which ALTERs it) could
-- never replay from an empty database (P3018 on shadow replay).
-- This migration recreates the pre-hash shape the next migration
-- expects: plaintext-length `code`, no `attempts` column yet.
-- IF NOT EXISTS keeps it a no-op on databases where db push already
-- created the table.
CREATE TABLE IF NOT EXISTS `otp_code` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(36) NULL,
    `email` VARCHAR(255) NULL,
    `code` VARCHAR(32) NOT NULL,
    `purpose` VARCHAR(30) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `otp_code_email_idx`(`email`),
    INDEX `otp_code_userId_idx`(`userId`),
    INDEX `otp_code_purpose_idx`(`purpose`),
    INDEX `otp_code_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
