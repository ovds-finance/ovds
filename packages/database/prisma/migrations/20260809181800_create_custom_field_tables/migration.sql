-- Create CustomField and CustomFieldValue tables
-- Migration: 20260809181800_create_custom_field_tables

-- ── CustomField ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS `custom_field` (
  `id`           VARCHAR(36)   NOT NULL PRIMARY KEY,
  `companyId`    VARCHAR(36)   NULL,
  `feature`      VARCHAR(50)   NOT NULL,
  `label`        VARCHAR(200)  NOT NULL,
  `type`         VARCHAR(20)   NOT NULL DEFAULT 'TEXT',
  `options`      LONGTEXT      NULL,
  `isRequired`   TINYINT(1)    NOT NULL DEFAULT 0,
  `sortOrder`    INT           NOT NULL DEFAULT 0,
  `isActive`     TINYINT(1)    NOT NULL DEFAULT 1,
  `placeholder`  VARCHAR(200)  NULL,
  `hint`         VARCHAR(500)  NULL,
  `defaultValue` LONGTEXT      NULL,
  `width`        VARCHAR(20)   NULL DEFAULT 'full',
  `createdAt`    DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`    DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `custom_field_companyId_feature_idx` (`companyId`, `feature`),
  CONSTRAINT `custom_field_companyId_fkey`
    FOREIGN KEY (`companyId`) REFERENCES `company` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── CustomFieldValue ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS `custom_field_value` (
  `id`            VARCHAR(36)   NOT NULL PRIMARY KEY,
  `customFieldId` VARCHAR(36)   NOT NULL,
  `entityId`      VARCHAR(36)   NOT NULL,
  `value`         LONGTEXT      NULL,
  `companyId`     VARCHAR(36)   NULL,
  `createdAt`     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `custom_field_value_customFieldId_entityId_key` (`customFieldId`, `entityId`),
  INDEX `custom_field_value_entityId_idx` (`entityId`),
  INDEX `custom_field_value_companyId_idx` (`companyId`),
  CONSTRAINT `custom_field_value_customFieldId_fkey`
    FOREIGN KEY (`customFieldId`) REFERENCES `custom_field` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `custom_field_value_companyId_fkey`
    FOREIGN KEY (`companyId`) REFERENCES `company` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;