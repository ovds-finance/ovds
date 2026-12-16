-- kernel_sector_models
-- History repair (2026-12-15): the original version of this migration was
-- a full from-empty CREATE dump (8423 lines) recorded as applied after a
-- `prisma db push` recovery. In sequence it could never replay: earlier
-- migrations already create those tables (1050 duplicate-table), and the
-- missing `otp_code` creation had already broken the chain before it
-- (now fixed by 20261209120000_create_otp_code).
-- This file is now the true incremental diff from the pre-baseline
-- migration state (all migrations before 20261215*) to the current
-- schema: new sector/kernel tables plus ALTERs to existing tables.
-- Generated with:
--   prisma migrate diff --from-migrations <pre-20261215 migrations>
--     --to-schema prisma/schema.prisma --script
-- Databases that applied the old dump via db push already have this
-- end-state schema and have this migration recorded as applied; if
-- `migrate deploy` reports a checksum mismatch for it, run
-- `prisma migrate resolve --applied 20261215000001_kernel_sector_models`
-- (no SQL is re-run; the schema is already at the end state).
-- DropForeignKey
ALTER TABLE `account` DROP FOREIGN KEY `account_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `accreditation_item` DROP FOREIGN KEY `fk_ai_checklist`;

-- DropForeignKey
ALTER TABLE `auditlog` DROP FOREIGN KEY `AuditLog_userId_fkey`;

-- DropForeignKey
ALTER TABLE `company_module` DROP FOREIGN KEY `company_module_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `custom_field` DROP FOREIGN KEY `custom_field_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `custom_field_value` DROP FOREIGN KEY `custom_field_value_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `custom_field_value` DROP FOREIGN KEY `custom_field_value_customFieldId_fkey`;

-- DropForeignKey
ALTER TABLE `delivery_performance` DROP FOREIGN KEY `delivery_performance_DispatchDocketId_fkey`;

-- DropForeignKey
ALTER TABLE `delivery_performance` DROP FOREIGN KEY `delivery_performance_SalesOrderId_fkey`;

-- DropForeignKey
ALTER TABLE `dispatch_docket` DROP FOREIGN KEY `dispatch_docket_SalesOrderId_fkey`;

-- DropForeignKey
ALTER TABLE `dispatch_docket_line` DROP FOREIGN KEY `dispatch_docket_line_DispatchDocketId_fkey`;

-- DropForeignKey
ALTER TABLE `dispatch_docket_line` DROP FOREIGN KEY `dispatch_docket_line_SalesOrderLineId_fkey`;

-- DropForeignKey
ALTER TABLE `employee` DROP FOREIGN KEY `Employee_departmentId_fkey`;

-- DropForeignKey
ALTER TABLE `invoiceitem` DROP FOREIGN KEY `InvoiceItem_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `iot_alert` DROP FOREIGN KEY `iot_alert_deviceId_fkey`;

-- DropForeignKey
ALTER TABLE `iot_billing_trigger` DROP FOREIGN KEY `iot_billing_trigger_deviceId_fkey`;

-- DropForeignKey
ALTER TABLE `iot_telemetry` DROP FOREIGN KEY `iot_telemetry_deviceId_fkey`;

-- DropForeignKey
ALTER TABLE `item` DROP FOREIGN KEY `Item_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `item` DROP FOREIGN KEY `Item_groupId_fkey`;

-- DropForeignKey
ALTER TABLE `item` DROP FOREIGN KEY `Item_warehouseId_fkey`;

-- DropForeignKey
ALTER TABLE `journalentry` DROP FOREIGN KEY `journalentry_closingEntryId_fkey`;

-- DropForeignKey
ALTER TABLE `journalentry` DROP FOREIGN KEY `journalentry_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `journalentry` DROP FOREIGN KEY `journalentry_openingEntryId_fkey`;

-- DropForeignKey
ALTER TABLE `journalline` DROP FOREIGN KEY `JournalLine_accountId_fkey`;

-- DropForeignKey
ALTER TABLE `journalline` DROP FOREIGN KEY `JournalLine_journalEntryId_fkey`;

-- DropForeignKey
ALTER TABLE `journalline` DROP FOREIGN KEY `journalline_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `master_compliance_item` DROP FOREIGN KEY `fk_mci_checklist`;

-- DropForeignKey
ALTER TABLE `monetization_entitlement` DROP FOREIGN KEY `monetization_entitlement_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `monetization_purchase` DROP FOREIGN KEY `monetization_purchase_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `monetization_purchase` DROP FOREIGN KEY `monetization_purchase_productId_fkey`;

-- DropForeignKey
ALTER TABLE `monetization_subscription` DROP FOREIGN KEY `monetization_subscription_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `monetization_subscription` DROP FOREIGN KEY `monetization_subscription_productId_fkey`;

-- DropForeignKey
ALTER TABLE `monetization_trial` DROP FOREIGN KEY `monetization_trial_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `monetization_trial` DROP FOREIGN KEY `monetization_trial_productId_fkey`;

-- DropForeignKey
ALTER TABLE `offline_device_registry` DROP FOREIGN KEY `offline_device_registry_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `ota_update_job` DROP FOREIGN KEY `ota_update_job_deviceId_fkey`;

-- DropForeignKey
ALTER TABLE `sales_order_credit_note` DROP FOREIGN KEY `sales_order_credit_note_SalesOrderId_fkey`;

-- DropForeignKey
ALTER TABLE `sales_order_credit_note_item` DROP FOREIGN KEY `sales_order_credit_note_item_CreditNoteId_fkey`;

-- DropForeignKey
ALTER TABLE `sales_order_credit_note_item` DROP FOREIGN KEY `sales_order_credit_note_item_SalesOrderLineId_fkey`;

-- DropForeignKey
ALTER TABLE `sales_order_line` DROP FOREIGN KEY `sales_order_line_SalesOrderId_fkey`;

-- DropForeignKey
ALTER TABLE `sales_order_ship_to_address` DROP FOREIGN KEY `sales_order_ship_to_address_SalesOrderId_fkey`;

-- DropForeignKey
ALTER TABLE `setting` DROP FOREIGN KEY `setting_categoryId_fkey`;

-- DropForeignKey
ALTER TABLE `setting` DROP FOREIGN KEY `setting_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `setting` DROP FOREIGN KEY `setting_groupId_fkey`;

-- DropForeignKey
ALTER TABLE `setting_group` DROP FOREIGN KEY `setting_group_categoryId_fkey`;

-- DropForeignKey
ALTER TABLE `setting_value` DROP FOREIGN KEY `setting_value_companyId_fkey`;

-- DropForeignKey
ALTER TABLE `stock_demand_by_order` DROP FOREIGN KEY `stock_demand_by_order_dispatchDocketId_fkey`;

-- DropForeignKey
ALTER TABLE `stock_demand_by_order` DROP FOREIGN KEY `stock_demand_by_order_salesOrderId_fkey`;

-- DropIndex
DROP INDEX `account_code_companyId_key` ON `account`;

-- DropIndex
DROP INDEX `account_companyId_idx` ON `account`;

-- DropIndex
DROP INDEX `bill_entityId_idx` ON `bill`;

-- DropIndex
DROP INDEX `delivery_performance_DispatchDocketId_fkey` ON `delivery_performance`;

-- DropIndex
DROP INDEX `Department_name_key` ON `department`;

-- DropIndex
DROP INDEX `IncomeTaxFiling_fiscalYear_key` ON `incometaxfiling`;

-- DropIndex
DROP INDEX `Invoice_invoiceNumber_key` ON `invoice`;

-- DropIndex
DROP INDEX `invoice_entityId_idx` ON `invoice`;

-- DropIndex
DROP INDEX `iot_fiscal_event_billingTriggerId_idx` ON `iot_fiscal_event`;

-- DropIndex
DROP INDEX `iot_fiscal_event_companyId_idx` ON `iot_fiscal_event`;

-- DropIndex
DROP INDEX `iot_fiscal_event_deviceId_idx` ON `iot_fiscal_event`;

-- DropIndex
DROP INDEX `iot_fiscal_event_industryContext_idx` ON `iot_fiscal_event`;

-- DropIndex
DROP INDEX `iot_fiscal_event_period_idx` ON `iot_fiscal_event`;

-- DropIndex
DROP INDEX `iot_fiscal_event_taxType_idx` ON `iot_fiscal_event`;

-- DropIndex
DROP INDEX `Item_code_key` ON `item`;

-- DropIndex
DROP INDEX `Item_companyId_fkey` ON `item`;

-- DropIndex
DROP INDEX `journalentry_closingEntryId_fkey` ON `journalentry`;

-- DropIndex
DROP INDEX `journalentry_companyId_idx` ON `journalentry`;

-- DropIndex
DROP INDEX `journalentry_entityId_idx` ON `journalentry`;

-- DropIndex
DROP INDEX `journalentry_openingEntryId_fkey` ON `journalentry`;

-- DropIndex
DROP INDEX `journalline_companyId_idx` ON `journalline`;

-- DropIndex
DROP INDEX `journalline_journalEntryId_fkey` ON `journalline`;

-- DropIndex
DROP INDEX `monetization_purchase_productId_fkey` ON `monetization_purchase`;

-- DropIndex
DROP INDEX `monetization_subscription_productId_fkey` ON `monetization_subscription`;

-- DropIndex
DROP INDEX `monetization_trial_productId_fkey` ON `monetization_trial`;

-- DropIndex
DROP INDEX `NotificationTemplate_name_key` ON `notificationtemplate`;

-- DropIndex
DROP INDEX `sales_order_credit_note_item_SalesOrderLineId_fkey` ON `sales_order_credit_note_item`;

-- DropIndex
DROP INDEX `sales_order_line_ItemId_idx` ON `sales_order_line`;

-- DropIndex
DROP INDEX `setting_group_key_key` ON `setting_group`;

-- DropIndex
DROP INDEX `VatFiling_period_key` ON `vatfiling`;

-- AlterTable
ALTER TABLE `account` DROP COLUMN `createdAt`,
    DROP COLUMN `updatedAt`,
    ADD COLUMN `allowPosting` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `ifrsTag` VARCHAR(191) NULL,
    ADD COLUMN `ipsasTag` VARCHAR(191) NULL,
    ADD COLUMN `isLeaf` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `nameAm` VARCHAR(191) NULL,
    ADD COLUMN `nameTi` VARCHAR(191) NULL,
    ADD COLUMN `tenantId` VARCHAR(191) NOT NULL,
    MODIFY `category` ENUM('HEADER', 'CASH', 'BANK', 'ACCOUNTS_RECEIVABLE', 'ACCOUNTS_PAYABLE', 'INVENTORY', 'FIXED_ASSET', 'CURRENT_ASSET', 'CURRENT_LIABILITY', 'LONG_TERM_LIABILITY', 'EQUITY', 'REVENUE', 'OTHER_INCOME', 'OPERATING_EXPENSE', 'COST_OF_GOODS_SOLD', 'OTHER_EXPENSE', 'INVESTMENT', 'TAX') NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL;

-- AlterTable
ALTER TABLE `accreditation_checklist` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    MODIFY `dateOfAdmission` DATETIME(3) NULL,
    MODIFY `dateOfReport` DATETIME(3) NULL,
    MODIFY `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY `updatedAt` DATETIME(3) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `accreditation_item` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `checklistId` VARCHAR(191) NOT NULL,
    MODIFY `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY `updatedAt` DATETIME(3) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `auditlog` MODIFY `userId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `bank_statement_line` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `bankAccountId` VARCHAR(191) NOT NULL,
    MODIFY `type` ENUM('CREDIT', 'DEBIT') NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `bankaccount` DROP COLUMN `currency`,
    ADD COLUMN `accountStatus` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN `accountType` VARCHAR(20) NOT NULL DEFAULT 'BANK',
    ADD COLUMN `currencyCode` VARCHAR(191) NOT NULL DEFAULT 'ETB';

-- AlterTable
ALTER TABLE `banktransaction` ADD COLUMN `category` VARCHAR(100) NULL,
    ADD COLUMN `categoryId` VARCHAR(36) NULL,
    ADD COLUMN `companyId` VARCHAR(191) NULL,
    ADD COLUMN `duplicateOfId` VARCHAR(36) NULL,
    ADD COLUMN `isDuplicate` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `bill` DROP COLUMN `entityId`,
    ADD COLUMN `date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `hsCode` VARCHAR(20) NULL,
    ADD COLUMN `isRecurring` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `recurringInterval` VARCHAR(20) NULL,
    ADD COLUMN `recurringNextDate` DATETIME(3) NULL,
    ADD COLUMN `vendorFsNo` VARCHAR(50) NULL,
    ADD COLUMN `vendorVatRegNo` VARCHAR(50) NULL,
    ADD COLUMN `whtAmount` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    ADD COLUMN `whtType` VARCHAR(20) NULL,
    MODIFY `placementDate` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `billpayment` ADD COLUMN `bankTransactionId` VARCHAR(191) NULL,
    ADD COLUMN `gatewayName` VARCHAR(50) NULL,
    ADD COLUMN `gatewayRef` VARCHAR(200) NULL;

-- AlterTable
ALTER TABLE `biometricdata` MODIFY `type` ENUM('FINGERPRINT', 'FACE', 'IRIS', 'VOICE', 'CARD') NOT NULL;

-- AlterTable
ALTER TABLE `businessloan` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `client_node` ADD COLUMN `revoked` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `collectioncase` MODIFY `stage` ENUM('NEW', 'ASSIGNED', 'CONTACTED', 'PROMISE_TO_PAY', 'PARTIAL_PAYMENT', 'LEGAL', 'WRITTEN_OFF', 'CLOSED') NOT NULL DEFAULT 'NEW';

-- AlterTable
ALTER TABLE `company` ADD COLUMN `accountingStandard` VARCHAR(191) NOT NULL DEFAULT 'IFRS',
    ADD COLUMN `apiKey` VARCHAR(100) NULL,
    ADD COLUMN `baseCurrency` VARCHAR(191) NOT NULL DEFAULT 'ETB',
    ADD COLUMN `businessType` VARCHAR(50) NULL,
    ADD COLUMN `fiscalYearStart` INTEGER NULL DEFAULT 7,
    ADD COLUMN `industry` VARCHAR(100) NULL,
    ADD COLUMN `language` VARCHAR(10) NULL DEFAULT 'en',
    ADD COLUMN `location` VARCHAR(200) NULL,
    ADD COLUMN `logoUrl` VARCHAR(500) NULL,
    ADD COLUMN `primarySector` ENUM('COMMERCIAL', 'BANK', 'GOV', 'FACTORY', 'NGO', 'CONSTRUCTION') NOT NULL,
    ADD COLUMN `sectorTemplateId` VARCHAR(36) NULL,
    ADD COLUMN `teamSize` VARCHAR(50) NULL,
    ADD COLUMN `tenantId` VARCHAR(36) NULL,
    ADD COLUMN `tin` VARCHAR(15) NULL,
    ADD COLUMN `vatNumber` VARCHAR(15) NULL,
    MODIFY `type` ENUM('MANUFACTURING', 'LARGE_ENTERPRISE', 'MEDIUM_ENTERPRISE', 'SMALL_BUSINESS', 'FREELANCER', 'RETAIL', 'WHOLESALE', 'NGO', 'GOVERNMENT') NOT NULL,
    MODIFY `environment` ENUM('STAGING', 'PRODUCTION', 'DEVELOPMENT', 'ON_PREMISE') NOT NULL DEFAULT 'PRODUCTION';

-- AlterTable
ALTER TABLE `company_module` DROP PRIMARY KEY,
    ADD COLUMN `activatedAt` DATETIME(3) NULL,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `custom_field` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    MODIFY `type` ENUM('TEXT', 'TEXTAREA', 'NUMBER', 'DATE', 'TIME', 'DATETIME', 'SELECT', 'MULTISELECT', 'CHECKBOX', 'TOGGLE', 'EMAIL', 'PHONE', 'URL') NOT NULL DEFAULT 'TEXT',
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `custom_field_value` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `customFieldId` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `customer` ADD COLUMN `userId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `customerinteraction` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `customerloyalty` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `debitnote` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `debitDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY `subtotal` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    MODIFY `taxAmount` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    MODIFY `total` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    MODIFY `status` VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
    MODIFY `companyId` VARCHAR(191) NULL,
    MODIFY `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `deduction` MODIFY `reason` ENUM('DISCOUNT', 'RETURN', 'DISPUTE', 'DAMAGE', 'SHORT_PAYMENT', 'OTHER') NULL,
    MODIFY `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'RESOLVED') NOT NULL DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE `delivery_performance` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    MODIFY `SalesOrderId` VARCHAR(191) NOT NULL,
    MODIFY `DispatchDocketId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `department` ADD COLUMN `code` VARCHAR(50) NULL,
    ADD COLUMN `description` TEXT NULL,
    ADD COLUMN `isActive` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `parentId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `disasterfundcontribution` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `dispatch_docket` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `SalesOrderId` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    MODIFY `notes` TEXT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `dispatch_docket_line` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `DispatchDocketId` VARCHAR(191) NOT NULL,
    MODIFY `SalesOrderLineId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `eims_bulk_job` MODIFY `submissionMode` VARCHAR(10) NOT NULL DEFAULT 'sandbox',
    ALTER COLUMN `updatedAt` DROP DEFAULT;

-- AlterTable
ALTER TABLE `eims_certificate` ALTER COLUMN `updatedAt` DROP DEFAULT;

-- AlterTable
ALTER TABLE `eims_receipt` MODIFY `submissionMode` VARCHAR(10) NOT NULL DEFAULT 'sandbox',
    ALTER COLUMN `updatedAt` DROP DEFAULT;

-- AlterTable
ALTER TABLE `eims_registration` ADD COLUMN `reason` VARCHAR(500) NULL,
    MODIFY `submissionMode` VARCHAR(10) NOT NULL DEFAULT 'sandbox',
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    MODIFY `signatureVerifiedAt` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `eims_source_system` ADD COLUMN `enterpriseId` VARCHAR(100) NULL,
    ADD COLUMN `enterpriseName` VARCHAR(200) NULL,
    ADD COLUMN `establishmentName` VARCHAR(200) NULL,
    ADD COLUMN `registrationStep` VARCHAR(30) NULL DEFAULT 'ENTERPRISE_SELECTED',
    ALTER COLUMN `updatedAt` DROP DEFAULT;

-- AlterTable
ALTER TABLE `eims_summary_report` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    MODIFY `periodStart` DATETIME NOT NULL,
    MODIFY `periodEnd` DATETIME NOT NULL,
    MODIFY `submissionMode` VARCHAR(10) NOT NULL DEFAULT 'sandbox',
    MODIFY `submittedAt` DATETIME(3) NULL,
    MODIFY `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY `updatedAt` DATETIME(3) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `employee` ADD COLUMN `pensionExempt` BOOLEAN NOT NULL DEFAULT false,
    MODIFY `departmentId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `entity` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    MODIFY `parentId` VARCHAR(191) NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `etax_submission_record` MODIFY `mode` VARCHAR(10) NOT NULL DEFAULT 'sandbox';

-- AlterTable
ALTER TABLE `expense_claim` DROP COLUMN `currency`,
    ADD COLUMN `currencyCode` VARCHAR(191) NOT NULL DEFAULT 'ETB';

-- AlterTable
ALTER TABLE `fiscalyear` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    MODIFY `closedBy` VARCHAR(191) NULL,
    MODIFY `closingEntryId` VARCHAR(191) NULL,
    MODIFY `openingEntryId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `incometaxfiling` ADD COLUMN `grossIncome` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    ADD COLUMN `permanentAddBacks` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    ADD COLUMN `permanentDeductions` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    ADD COLUMN `provisionalPaid` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    ADD COLUMN `timingDifferences` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    ADD COLUMN `whtCredits` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000;

-- AlterTable
ALTER TABLE `investment` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `invoice` DROP COLUMN `entityId`,
    ADD COLUMN `dispatchDocketId` VARCHAR(36) NULL,
    ADD COLUMN `drrfAmount` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    ADD COLUMN `drrfRate` DECIMAL(5, 4) NOT NULL DEFAULT 0.0100,
    ADD COLUMN `fsNo` VARCHAR(50) NULL,
    ADD COLUMN `glReference` VARCHAR(100) NULL,
    ADD COLUMN `items` LONGTEXT NULL,
    MODIFY `status` ENUM('DRAFT', 'PENDING', 'PAID', 'PARTIAL', 'OVERDUE', 'CANCELLED', 'VOID', 'SENT', 'POSTED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE `invoiceactivity` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `invoiceitem` MODIFY `itemId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `invoicepayment` ADD COLUMN `bankTransactionId` VARCHAR(191) NULL,
    ADD COLUMN `gatewayName` VARCHAR(50) NULL,
    ADD COLUMN `gatewayRef` VARCHAR(200) NULL;

-- AlterTable
ALTER TABLE `iot_alert` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `deviceId` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `iot_billing_trigger` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `deviceId` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `iot_dashboard_widget` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `iot_device` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `iot_fiscal_event` DROP PRIMARY KEY,
    DROP COLUMN `billingTriggerId`,
    DROP COLUMN `grossAmount`,
    DROP COLUMN `industryContext`,
    DROP COLUMN `netPayable`,
    DROP COLUMN `taxAmount`,
    DROP COLUMN `taxRate`,
    DROP COLUMN `taxType`,
    ADD COLUMN `amount` DECIMAL(18, 2) NOT NULL,
    ADD COLUMN `triggerId` VARCHAR(191) NOT NULL,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `deviceId` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    MODIFY `fiscalSignature` VARCHAR(255) NOT NULL,
    MODIFY `recordedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `iot_telemetry` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `deviceId` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `item` DROP COLUMN `barcode`,
    DROP COLUMN `category`,
    DROP COLUMN `code`,
    DROP COLUMN `costPrice`,
    DROP COLUMN `description`,
    DROP COLUMN `imageUrl`,
    DROP COLUMN `isActive`,
    DROP COLUMN `maxOrderQty`,
    DROP COLUMN `minOrderQty`,
    DROP COLUMN `reorderLevel`,
    DROP COLUMN `salePrice`,
    DROP COLUMN `stock`,
    DROP COLUMN `unit`,
    DROP COLUMN `vatRate`,
    ADD COLUMN `nameAm` VARCHAR(191) NULL,
    ADD COLUMN `nameTi` VARCHAR(191) NULL,
    ADD COLUMN `qtyOnHand` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    ADD COLUMN `sellingPrice` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    ADD COLUMN `sku` VARCHAR(191) NOT NULL,
    ADD COLUMN `standardCost` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    ADD COLUMN `tenantId` VARCHAR(191) NOT NULL,
    ADD COLUMN `uom` VARCHAR(191) NOT NULL,
    ADD COLUMN `vatRatePct` DECIMAL(5, 2) NOT NULL DEFAULT 15,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    MODIFY `itemType` VARCHAR(191) NOT NULL;

-- AlterTable
ALTER TABLE `itemvariant` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `journalentry` DROP COLUMN `closingEntryId`,
    DROP COLUMN `date`,
    DROP COLUMN `entityId`,
    DROP COLUMN `openingEntryId`,
    DROP COLUMN `reference`,
    DROP COLUMN `updatedAt`,
    ADD COLUMN `createdBy` VARCHAR(191) NOT NULL,
    ADD COLUMN `currency` VARCHAR(191) NOT NULL DEFAULT 'ETB',
    ADD COLUMN `entryHash` VARCHAR(191) NOT NULL,
    ADD COLUMN `entryNumber` VARCHAR(191) NOT NULL,
    ADD COLUMN `exchangeRate` DECIMAL(18, 6) NOT NULL DEFAULT 1,
    ADD COLUMN `idempotencyKey` VARCHAR(191) NOT NULL,
    ADD COLUMN `morIrn` VARCHAR(191) NULL,
    ADD COLUMN `postingDate` DATETIME(3) NOT NULL,
    ADD COLUMN `previousHash` VARCHAR(191) NOT NULL,
    ADD COLUMN `reversedById` VARCHAR(191) NULL,
    ADD COLUMN `sequenceNo` BIGINT NOT NULL,
    ADD COLUMN `sourceDocumentId` VARCHAR(191) NOT NULL,
    ADD COLUMN `sourceModule` VARCHAR(191) NOT NULL,
    ADD COLUMN `sourceSector` ENUM('COMMERCIAL', 'BANK', 'GOV', 'FACTORY', 'NGO', 'CONSTRUCTION') NOT NULL,
    ADD COLUMN `tenantId` VARCHAR(191) NOT NULL,
    MODIFY `status` ENUM('DRAFT', 'POSTED', 'REVERSED') NOT NULL DEFAULT 'POSTED',
    MODIFY `companyId` VARCHAR(191) NOT NULL;

-- AlterTable
ALTER TABLE `journalline` DROP COLUMN `description`,
    DROP COLUMN `taxType`,
    ADD COLUMN `baseCredit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `baseDebit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `branchId` VARCHAR(191) NULL,
    ADD COLUMN `budgetVoteId` VARCHAR(191) NULL,
    ADD COLUMN `costCenterId` VARCHAR(191) NULL,
    ADD COLUMN `fundId` VARCHAR(191) NULL,
    ADD COLUMN `grantId` VARCHAR(191) NULL,
    ADD COLUMN `lineNo` INTEGER NOT NULL,
    ADD COLUMN `projectId` VARCHAR(191) NULL,
    ADD COLUMN `subLedgerRefId` VARCHAR(191) NULL,
    ADD COLUMN `subLedgerType` VARCHAR(191) NULL,
    ADD COLUMN `tenantId` VARCHAR(191) NOT NULL,
    MODIFY `debit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    MODIFY `credit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    MODIFY `companyId` VARCHAR(191) NOT NULL;

-- AlterTable
ALTER TABLE `lease` MODIFY `leaseType` VARCHAR(20) NOT NULL DEFAULT 'FINANCE';

-- AlterTable
ALTER TABLE `ledgermappingrule` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    MODIFY `debitAccountId` VARCHAR(191) NOT NULL,
    MODIFY `creditAccountId` VARCHAR(191) NOT NULL,
    MODIFY `costCenterId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `loanrepayment` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `master_compliance_checklist` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    MODIFY `testDate` DATETIME(3) NULL,
    MODIFY `releaseDate` DATETIME(3) NULL,
    MODIFY `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY `updatedAt` DATETIME(3) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `master_compliance_item` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `checklistId` VARCHAR(191) NOT NULL,
    MODIFY `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY `updatedAt` DATETIME(3) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `module` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `monetization_entitlement` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `monetization_product` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `monetization_purchase` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    MODIFY `productId` VARCHAR(191) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `monetization_subscription` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    MODIFY `productId` VARCHAR(191) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `monetization_trial` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    MODIFY `productId` VARCHAR(191) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `mor_acknowledgement_receipt` DROP PRIMARY KEY,
    ADD COLUMN `ackPayload` LONGTEXT NULL,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `notification` ADD COLUMN `companyId` VARCHAR(191) NULL,
    MODIFY `type` ENUM('INFO', 'WARNING', 'ERROR', 'SUCCESS', 'ALERT', 'SYSTEM', 'PAYROLL', 'LEAVE', 'ATTENDANCE') NOT NULL DEFAULT 'INFO';

-- AlterTable
ALTER TABLE `notificationcampaign` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `notificationtemplate` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `offline_device_registry` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `ota_update_job` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `deviceId` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `paymentbatch` ADD COLUMN `approvedAt` DATETIME(3) NULL,
    ADD COLUMN `approvedBy` VARCHAR(100) NULL,
    ADD COLUMN `bankAccountId` VARCHAR(191) NULL,
    ADD COLUMN `cashDiscount` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `cashDiscountPct` DECIMAL(5, 2) NULL,
    ADD COLUMN `chequeNumber` VARCHAR(100) NULL,
    ADD COLUMN `dueDateFrom` DATETIME(3) NULL,
    ADD COLUMN `dueDateTo` DATETIME(3) NULL,
    ADD COLUMN `includeWht` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `maxAmount` DECIMAL(18, 2) NULL,
    ADD COLUMN `minAmount` DECIMAL(18, 2) NULL,
    ADD COLUMN `paymentMethod` VARCHAR(50) NULL,
    ADD COLUMN `paymentReference` VARCHAR(200) NULL,
    ADD COLUMN `paymentRunDate` DATETIME(3) NULL,
    ADD COLUMN `priority` VARCHAR(20) NULL DEFAULT 'DUE_DATE',
    ADD COLUMN `submittedAt` DATETIME(3) NULL,
    ADD COLUMN `submittedBy` VARCHAR(100) NULL,
    ADD COLUMN `vendorIds` LONGTEXT NULL,
    MODIFY `type` ENUM('VENDOR', 'CUSTOMER', 'ACCOUNTS_PAYABLE', 'ACCOUNTS_RECEIVABLE') NOT NULL DEFAULT 'VENDOR',
    MODIFY `status` ENUM('DRAFT', 'PENDING', 'SUBMITTED', 'APPROVED', 'EXPORTED', 'PAID', 'PARTIAL', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE `paymentbatchitem` ADD COLUMN `bankAccountId` VARCHAR(191) NULL,
    ADD COLUMN `cashDiscount` DECIMAL(18, 2) NULL,
    ADD COLUMN `chequeNumber` VARCHAR(100) NULL,
    ADD COLUMN `companyId` VARCHAR(191) NULL,
    ADD COLUMN `dueDate` DATETIME(3) NULL,
    ADD COLUMN `isPriority` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `netPayable` DECIMAL(18, 2) NULL DEFAULT 0,
    ADD COLUMN `paidAt` DATETIME(3) NULL,
    ADD COLUMN `paymentMethod` VARCHAR(50) NULL,
    ADD COLUMN `reference` VARCHAR(200) NULL,
    ADD COLUMN `status` VARCHAR(20) NULL DEFAULT 'PENDING',
    ADD COLUMN `vendorName` VARCHAR(200) NULL,
    ADD COLUMN `whtAmount` DECIMAL(18, 2) NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `purchase_order` DROP COLUMN `currency`,
    ADD COLUMN `currencyCode` VARCHAR(191) NOT NULL DEFAULT 'ETB';

-- AlterTable
ALTER TABLE `purchase_receipt` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    MODIFY `purchaseOrderId` VARCHAR(191) NULL,
    MODIFY `vendorId` VARCHAR(191) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `sales_order` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    MODIFY `notes` TEXT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `sales_order_credit_note` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `SalesOrderId` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `sales_order_credit_note_item` DROP PRIMARY KEY,
    ADD COLUMN `companyId` VARCHAR(191) NULL,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `CreditNoteId` VARCHAR(191) NOT NULL,
    MODIFY `SalesOrderLineId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `sales_order_line` DROP PRIMARY KEY,
    DROP COLUMN `OrderedCubic`,
    ADD COLUMN `companyId` VARCHAR(191) NULL,
    ADD COLUMN `lineTotal` DECIMAL(18, 4) NULL,
    ADD COLUMN `taxAmount` DECIMAL(18, 4) NULL,
    ADD COLUMN `taxRate` DECIMAL(5, 2) NULL,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `SalesOrderId` VARCHAR(191) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `sales_order_ship_to_address` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `SalesOrderId` VARCHAR(191) NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `scanned_bill` DROP COLUMN `currency`,
    ADD COLUMN `bankRef` VARCHAR(100) NULL,
    ADD COLUMN `creditPart` TEXT NULL,
    ADD COLUMN `currencyCode` VARCHAR(10) NOT NULL DEFAULT 'ETB',
    ADD COLUMN `debitPart` TEXT NULL,
    ADD COLUMN `paidName` TEXT NULL,
    ADD COLUMN `paidRef` TEXT NULL,
    MODIFY `source` VARCHAR(200) NULL;

-- AlterTable
ALTER TABLE `setting` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `categoryId` VARCHAR(191) NOT NULL,
    MODIFY `groupId` VARCHAR(191) NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `setting_category` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `setting_group` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `categoryId` VARCHAR(191) NOT NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `setting_input` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `component` VARCHAR(50) NULL,
    MODIFY `dependsValue` VARCHAR(100) NULL,
    MODIFY `layout` VARCHAR(20) NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `setting_value` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `stock_demand_by_order` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NULL,
    MODIFY `salesOrderId` VARCHAR(191) NULL,
    MODIFY `dispatchDocketId` VARCHAR(191) NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `stock_movement` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    MODIFY `itemId` VARCHAR(191) NOT NULL,
    MODIFY `type` ENUM('IN', 'OUT', 'ADJUSTMENT', 'TRANSFER') NOT NULL,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `stocktransaction` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `sync_queue` DROP PRIMARY KEY,
    MODIFY `id` VARCHAR(191) NOT NULL,
    MODIFY `companyId` VARCHAR(191) NOT NULL,
    MODIFY `status` ENUM('PENDING', 'SYNCING', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    MODIFY `lastError` VARCHAR(191) NULL,
    ALTER COLUMN `updatedAt` DROP DEFAULT,
    ADD PRIMARY KEY (`id`);

-- AlterTable
ALTER TABLE `ticket_reply` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `transferorderitem` ADD COLUMN `companyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `user` ADD COLUMN `fcmToken` VARCHAR(512) NULL,
    MODIFY `role` ENUM('SPURADMIN', 'SUPERADMIN', 'ADMIN', 'HR', 'OVDS', 'ACCOUNTING', 'AUDITOR', 'EMPLOYEE', 'CRM', 'IFRS_OFFICER', 'BANK_LIAISON', 'EXTERNAL_AUDITOR', 'DEVELOPER', 'CLIENT', 'PROJECT_MANAGER', 'PARTNER', 'FINANCE', 'SALES', 'PURCHASES', 'SECURITY', 'COMPLIANCE', 'DATA_CLERK', 'GUEST_PENDING_VERIFICATION', 'VERIFIED_TAXPAYER', 'VERIFIED_POS_SYNC', 'VERIFIED_AUDITOR', 'TAX_INSPECTOR') NOT NULL DEFAULT 'EMPLOYEE';

-- AlterTable
ALTER TABLE `vat_filing_record` ADD COLUMN `auditCertificateId` VARCHAR(36) NULL;

-- AlterTable
ALTER TABLE `vatfiling` ADD COLUMN `inputApportionmentPct` DECIMAL(5, 4) NOT NULL DEFAULT 1.0000,
    ADD COLUMN `inputCreditCarryForward` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    ADD COLUMN `periodLockedAt` DATETIME(3) NULL,
    ADD COLUMN `periodLockedBy` VARCHAR(36) NULL,
    MODIFY `outputVat` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    MODIFY `inputVat` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    MODIFY `netPayable` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    MODIFY `collected` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    MODIFY `paid` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    MODIFY `projected` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000;

-- DropTable
DROP TABLE `project`;

-- DropTable
DROP TABLE `taxrate`;

-- CreateTable
CREATE TABLE `role_app_access` (
    `id` VARCHAR(191) NOT NULL,
    `role` VARCHAR(50) NOT NULL,
    `appId` VARCHAR(191) NOT NULL,
    `accessLevel` ENUM('NONE', 'READ', 'WRITE', 'ADMIN') NOT NULL DEFAULT 'READ',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `role_app_access_role_idx`(`role`),
    INDEX `role_app_access_appId_idx`(`appId`),
    UNIQUE INDEX `role_app_access_role_appId_key`(`role`, `appId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_app` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `appId` VARCHAR(191) NULL,
    `name` VARCHAR(100) NOT NULL,
    `accessLevel` ENUM('NONE', 'READ', 'WRITE', 'ADMIN') NOT NULL DEFAULT 'READ',
    `grantedBy` VARCHAR(100) NULL,
    `grantedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `key` VARCHAR(255) NULL,
    `keyPrefix` VARCHAR(10) NULL,
    `lastUsedAt` DATETIME(3) NULL,
    `createdAt` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    UNIQUE INDEX `user_app_key_key`(`key`),
    INDEX `user_app_userId_idx`(`userId`),
    INDEX `user_app_appId_idx`(`appId`),
    UNIQUE INDEX `user_app_userId_appId_key`(`userId`, `appId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bankfeed` (
    `id` VARCHAR(191) NOT NULL,
    `bankAccountId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `provider` ENUM('PLAID', 'GOCARDLESS', 'MANUAL') NOT NULL DEFAULT 'MANUAL',
    `status` ENUM('CONNECTED', 'DISCONNECTED', 'ERROR', 'PENDING_AUTH') NOT NULL DEFAULT 'PENDING_AUTH',
    `lastSyncAt` DATETIME(3) NULL,
    `institutionId` VARCHAR(100) NULL,
    `institutionName` VARCHAR(200) NULL,
    `errorMessage` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `BankFeed_companyId_idx`(`companyId`),
    INDEX `BankFeed_bankAccountId_idx`(`bankAccountId`),
    INDEX `BankFeed_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bankfxrate` (
    `id` VARCHAR(191) NOT NULL,
    `fromCurrency` VARCHAR(3) NOT NULL,
    `toCurrency` VARCHAR(3) NOT NULL,
    `rate` DECIMAL(18, 6) NOT NULL,
    `rateDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `source` VARCHAR(50) NULL,
    `companyId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `BankFxRate_currency_idx`(`fromCurrency`, `toCurrency`),
    INDEX `bankfxrate_companyId_idx`(`companyId`),
    INDEX `bankfxrate_rateDate_idx`(`rateDate`),
    UNIQUE INDEX `BankFxRate_unique_key`(`fromCurrency`, `toCurrency`, `rateDate`, `companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `banktransactionfx` (
    `id` VARCHAR(191) NOT NULL,
    `bankTransactionId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `fromCurrency` VARCHAR(3) NOT NULL,
    `toCurrency` VARCHAR(3) NOT NULL,
    `originalAmount` DECIMAL(65, 30) NOT NULL,
    `convertedAmount` DECIMAL(65, 30) NOT NULL,
    `rateAtBooking` DECIMAL(18, 6) NOT NULL,
    `rateAtSettlement` DECIMAL(18, 6) NOT NULL,
    `gainLoss` DECIMAL(65, 30) NOT NULL,
    `reason` VARCHAR(50) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `BankTransactionFx_txn_idx`(`bankTransactionId`),
    INDEX `banktransactionfx_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bankmatchingrule` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `pattern` VARCHAR(200) NOT NULL,
    `type` VARCHAR(20) NOT NULL DEFAULT 'ANY',
    `categoryId` VARCHAR(36) NULL,
    `categoryName` VARCHAR(100) NULL,
    `priority` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `hits` INTEGER NOT NULL DEFAULT 0,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `bankmatchingrule_companyId_idx`(`companyId`),
    INDEX `bankmatchingrule_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reconciliation_period` (
    `id` VARCHAR(191) NOT NULL,
    `bankAccountId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `statementDate` DATETIME(3) NOT NULL,
    `openingBalance` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    `closingBalance` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    `reconciledBalance` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    `discrepancy` DECIMAL(65, 30) NOT NULL DEFAULT 0.000000000000000000000000000000,
    `status` ENUM('OPEN', 'IN_PROGRESS', 'PENDING_APPROVAL', 'COMPLETED', 'LOCKED') NOT NULL DEFAULT 'OPEN',
    `notes` TEXT NULL,
    `reconciledBy` VARCHAR(100) NULL,
    `reconciledAt` DATETIME(3) NULL,
    `approvedBy` VARCHAR(100) NULL,
    `approvedAt` DATETIME(3) NULL,
    `bankAccountName` VARCHAR(200) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ReconciliationPeriod_companyId_idx`(`companyId`),
    INDEX `ReconciliationPeriod_bankAccountId_idx`(`bankAccountId`),
    INDEX `ReconciliationPeriod_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reconciliation_report` (
    `id` VARCHAR(191) NOT NULL,
    `periodId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `reportType` VARCHAR(50) NOT NULL DEFAULT 'STATEMENT',
    `status` ENUM('DRAFT', 'FINAL', 'APPROVED') NOT NULL DEFAULT 'DRAFT',
    `generatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `generatedBy` VARCHAR(100) NULL,
    `approvedBy` VARCHAR(100) NULL,
    `approvedAt` DATETIME(3) NULL,
    `fileUrl` VARCHAR(500) NULL,
    `fileFormat` VARCHAR(20) NULL,
    `notes` TEXT NULL,

    INDEX `ReconciliationReport_periodId_idx`(`periodId`),
    INDEX `ReconciliationReport_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tenant` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `tenant_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fiscal_period` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `fiscalYear` INTEGER NOT NULL,
    `periodMonth` INTEGER NOT NULL,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NOT NULL,
    `isClosed` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `fiscal_period_tenantId_companyId_idx`(`tenantId`, `companyId`),
    UNIQUE INDEX `fiscal_period_companyId_fiscalYear_periodMonth_key`(`companyId`, `fiscalYear`, `periodMonth`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `party` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `partyType` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `tin` VARCHAR(191) NULL,
    `vatNumber` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `party_tenantId_companyId_idx`(`tenantId`, `companyId`),
    UNIQUE INDEX `party_companyId_code_key`(`companyId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `schedulecdeclaration` (
    `id` VARCHAR(191) NOT NULL,
    `year` INTEGER NOT NULL,
    `sector` VARCHAR(191) NOT NULL,
    `formType` VARCHAR(191) NOT NULL,
    `taxpayerInfo` LONGTEXT NOT NULL,
    `lines` LONGTEXT NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
    `ercaReference` VARCHAR(100) NULL,
    `filedAt` DATETIME(3) NULL,
    `companyId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ScheduleCDeclaration_companyId_idx`(`companyId`),
    INDEX `ScheduleCDeclaration_year_idx`(`year`),
    UNIQUE INDEX `schedulecdeclaration_companyId_year_sector_formType_key`(`companyId`, `year`, `sector`, `formType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `estimate` (
    `id` VARCHAR(191) NOT NULL,
    `estimateNumber` VARCHAR(50) NOT NULL,
    `customerName` VARCHAR(255) NOT NULL,
    `customerId` VARCHAR(191) NULL,
    `companyId` VARCHAR(191) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `dueDate` DATETIME(3) NULL,
    `subtotal` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `vatAmount` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `totalAmount` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `notes` TEXT NULL,
    `items` LONGTEXT NULL,
    `convertedInvoiceId` VARCHAR(36) NULL,
    `sentAt` DATETIME(3) NULL,
    `customerEmail` VARCHAR(200) NULL,
    `customerPhone` VARCHAR(50) NULL,
    `customerAddress` VARCHAR(500) NULL,
    `customerTin` VARCHAR(50) NULL,
    `paymentTerms` VARCHAR(20) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `estimate_companyId_idx`(`companyId`),
    INDEX `estimate_status_idx`(`status`),
    INDEX `estimate_date_idx`(`date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `warehousestock` (
    `id` VARCHAR(191) NOT NULL,
    `itemId` VARCHAR(191) NOT NULL,
    `warehouseId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `quantity` INTEGER NOT NULL DEFAULT 0,
    `committedQty` INTEGER NOT NULL DEFAULT 0,
    `incomingQty` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `WarehouseStock_companyId_idx`(`companyId`),
    INDEX `WarehouseStock_itemId_idx`(`itemId`),
    INDEX `WarehouseStock_warehouseId_idx`(`warehouseId`),
    UNIQUE INDEX `WarehouseStock_item_wh_unique`(`itemId`, `warehouseId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ledgerentry` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `journalEntryId` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `debit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `credit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `baseDebit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `baseCredit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'ETB',
    `exchangeRate` DECIMAL(18, 6) NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ledgerentry_tenantId_companyId_idx`(`tenantId`, `companyId`),
    INDEX `ledgerentry_journalEntryId_idx`(`journalEntryId`),
    INDEX `ledgerentry_accountId_idx`(`accountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `outbox_event` (
    `id` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `aggregateType` VARCHAR(50) NULL,
    `aggregateId` VARCHAR(36) NULL,
    `companyId` VARCHAR(36) NULL,
    `idempotencyKey` VARCHAR(150) NULL,
    `payload` LONGTEXT NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `maxAttempts` INTEGER NOT NULL DEFAULT 10,
    `availableAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastError` VARCHAR(1000) NULL,
    `processedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `OutboxEvent_status_availableAt_idx`(`status`, `availableAt`),
    INDEX `OutboxEvent_companyId_idx`(`companyId`),
    UNIQUE INDEX `OutboxEvent_type_idempotencyKey_key`(`type`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vatdeclaration` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `taxPeriod` VARCHAR(20) NOT NULL,
    `countryCode` VARCHAR(2) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `version` INTEGER NOT NULL DEFAULT 1,
    `totalNetSales` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    `totalVatDue` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    `totalVatDeductible` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    `netVatPayable` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `vatdeclaration_companyId_status_idx`(`companyId`, `status`),
    UNIQUE INDEX `vatdeclaration_companyId_taxPeriod_countryCode_version_key`(`companyId`, `taxPeriod`, `countryCode`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vatlineitem` (
    `id` VARCHAR(191) NOT NULL,
    `declarationId` VARCHAR(191) NOT NULL,
    `invoiceReference` VARCHAR(100) NULL,
    `rateCategory` VARCHAR(20) NOT NULL DEFAULT 'STANDARD',
    `percentage` DECIMAL(5, 4) NOT NULL DEFAULT 0.0000,
    `netAmount` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    `vatAmount` DECIMAL(18, 4) NOT NULL DEFAULT 0.000000000000000000000000000000,
    `isDeductible` BOOLEAN NOT NULL DEFAULT false,

    INDEX `vatlineitem_declarationId_idx`(`declarationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `taxauditlog` (
    `id` VARCHAR(191) NOT NULL,
    `declarationId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `action` VARCHAR(100) NOT NULL,
    `previousPayload` LONGTEXT NULL,
    `currentPayload` LONGTEXT NULL,
    `digitalSignature` VARCHAR(64) NULL,
    `timestamp` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `taxauditlog_declarationId_idx`(`declarationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pettycashfund` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `companyId` VARCHAR(36) NULL,
    `custodian` VARCHAR(200) NULL,
    `floatAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `currentBalance` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `accountId` VARCHAR(36) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `pettycashfund_companyId_idx`(`companyId`),
    INDEX `pettycashfund_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pettycashtransaction` (
    `id` VARCHAR(191) NOT NULL,
    `fundId` VARCHAR(36) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `type` VARCHAR(20) NOT NULL DEFAULT 'EXPENSE',
    `amount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `description` VARCHAR(500) NOT NULL,
    `category` VARCHAR(100) NULL,
    `receiptRef` VARCHAR(100) NULL,
    `performedBy` VARCHAR(200) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `PettyCashTransaction_companyId_idx`(`companyId`),
    INDEX `pettycashtransaction_fundId_idx`(`fundId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `goodsreceivednote` (
    `id` VARCHAR(191) NOT NULL,
    `grnNumber` VARCHAR(100) NOT NULL,
    `purchaseOrderId` VARCHAR(36) NULL,
    `billId` VARCHAR(36) NULL,
    `vendorId` VARCHAR(36) NULL,
    `vendorName` VARCHAR(200) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `receivedBy` VARCHAR(100) NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `warehouseId` VARCHAR(36) NULL,
    `notes` TEXT NULL,
    `companyId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `goodsreceivednote_grnNumber_key`(`grnNumber`),
    INDEX `goodsreceivednote_companyId_idx`(`companyId`),
    INDEX `goodsreceivednote_status_idx`(`status`),
    INDEX `goodsreceivednote_purchaseOrderId_idx`(`purchaseOrderId`),
    INDEX `goodsreceivednote_billId_idx`(`billId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `grnitem` (
    `id` VARCHAR(191) NOT NULL,
    `grnId` VARCHAR(191) NOT NULL,
    `itemId` VARCHAR(36) NULL,
    `companyId` VARCHAR(191) NULL,
    `description` VARCHAR(500) NULL,
    `orderedQty` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `receivedQty` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `rejectedQty` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `unitCost` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `totalCost` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `notes` VARCHAR(300) NULL,

    INDEX `GrnItem_companyId_idx`(`companyId`),
    INDEX `grnitem_grnId_idx`(`grnId`),
    INDEX `grnitem_itemId_idx`(`itemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `employeebenefitobligation` (
    `id` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(36) NOT NULL,
    `companyId` VARCHAR(36) NULL,
    `type` VARCHAR(30) NOT NULL DEFAULT 'GRATUITY',
    `yearsService` DECIMAL(6, 2) NOT NULL DEFAULT 0,
    `monthlySalary` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `obligationAmt` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `fundedAmt` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `deficitAmt` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `actuarialRate` DECIMAL(5, 2) NOT NULL DEFAULT 10,
    `valuationDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `journalEntryId` VARCHAR(36) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `employeebenefitobligation_employeeId_idx`(`employeeId`),
    INDEX `employeebenefitobligation_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `provision` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(36) NULL,
    `type` VARCHAR(30) NOT NULL DEFAULT 'OTHER',
    `description` VARCHAR(500) NOT NULL,
    `probability` VARCHAR(20) NOT NULL DEFAULT 'PROBABLE',
    `amount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `amountLow` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `amountHigh` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `expectedSettle` DATETIME(3) NULL,
    `discountRate` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    `journalEntryId` VARCHAR(36) NULL,
    `utilisedAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `reversedAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `provision_companyId_idx`(`companyId`),
    INDEX `provision_status_idx`(`status`),
    INDEX `provision_type_idx`(`type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `workflow_run` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `period` VARCHAR(7) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED',
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `summaryJson` LONGTEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `WorkflowRun_companyId_idx`(`companyId`),
    UNIQUE INDEX `WorkflowRun_companyId_period_key`(`companyId`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `workflow_task_run` (
    `id` VARCHAR(191) NOT NULL,
    `runId` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(64) NOT NULL,
    `label` VARCHAR(255) NOT NULL,
    `module` VARCHAR(32) NOT NULL,
    `status` VARCHAR(16) NOT NULL,
    `priority` VARCHAR(16) NOT NULL,
    `details` TEXT NULL,
    `warningsJson` TEXT NULL,
    `dataJson` TEXT NULL,
    `metaJson` TEXT NULL,
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,

    INDEX `WorkflowTaskRun_runId_idx`(`runId`),
    UNIQUE INDEX `WorkflowTaskRun_runId_taskId_key`(`runId`, `taskId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sector_template` (
    `id` VARCHAR(191) NOT NULL,
    `key` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `icon` VARCHAR(50) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `enabledModules` LONGTEXT NOT NULL,
    `defaultSettings` LONGTEXT NULL,
    `requiredFeatures` LONGTEXT NULL,
    `customFields` LONGTEXT NULL,
    `navigationConfig` LONGTEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `sector_template_key_key`(`key`),
    INDEX `sector_template_isActive_sortOrder_idx`(`isActive`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `dynamic_form_schema` (
    `id` VARCHAR(191) NOT NULL,
    `key` VARCHAR(100) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `category` VARCHAR(50) NOT NULL,
    `sector` VARCHAR(50) NULL,
    `countryCode` VARCHAR(2) NULL,
    `version` VARCHAR(20) NOT NULL DEFAULT '1.0',
    `schemaJson` LONGTEXT NOT NULL,
    `uiSchemaJson` LONGTEXT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `isSystem` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `dynamic_form_schema_key_key`(`key`),
    INDEX `dynamic_form_schema_category_sector_countryCode_idx`(`category`, `sector`, `countryCode`),
    INDEX `dynamic_form_schema_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tax_rate` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `rate` DECIMAL(65, 30) NOT NULL,
    `type` ENUM('VAT', 'INCOME_TAX', 'WITHHOLDING', 'DRRF', 'SALES_TAX', 'CUSTOM') NOT NULL DEFAULT 'VAT',
    `calculationType` ENUM('NORMAL', 'INCLUSIVE', 'COMPOUND', 'FIXED', 'WITHHOLDING') NOT NULL DEFAULT 'NORMAL',
    `appliesTo` LONGTEXT NULL,
    `description` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `isInclusive` BOOLEAN NOT NULL DEFAULT false,
    `isCompound` BOOLEAN NOT NULL DEFAULT false,
    `compoundParentId` VARCHAR(191) NULL,
    `specificAmount` DECIMAL(18, 2) NULL,
    `roundingRule` VARCHAR(20) NULL DEFAULT 'HALF_UP',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `TaxRate_name_key`(`name`),
    INDEX `tax_rate_type_idx`(`type`),
    INDEX `tax_rate_calculationType_idx`(`calculationType`),
    INDEX `tax_rate_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Project` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `status` ENUM('ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    `budget` DECIMAL(18, 2) NULL,
    `spent` DECIMAL(18, 2) NULL,
    `progress` INTEGER NULL,
    `startDate` DATETIME(3) NULL,
    `endDate` DATETIME(3) NULL,
    `manager` VARCHAR(200) NULL,
    `teamSize` INTEGER NULL,
    `companyId` VARCHAR(191) NULL,
    `createdBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Project_companyId_idx`(`companyId`),
    INDEX `Project_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `permission` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `description` TEXT NULL,
    `category` VARCHAR(100) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `companyId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Permission_name_key`(`name`),
    INDEX `permission_companyId_idx`(`companyId`),
    INDEX `permission_isActive_idx`(`isActive`),
    INDEX `permission_category_idx`(`category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_definition` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `isSystem` BOOLEAN NOT NULL DEFAULT false,
    `apiAccess` BOOLEAN NOT NULL DEFAULT false,
    `companyId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `role_definition_companyId_idx`(`companyId`),
    INDEX `role_definition_isActive_idx`(`isActive`),
    INDEX `role_definition_isSystem_idx`(`isSystem`),
    UNIQUE INDEX `role_definition_name_companyId_key`(`name`, `companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_permission` (
    `id` VARCHAR(191) NOT NULL,
    `roleId` VARCHAR(191) NOT NULL,
    `permissionId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `role_permission_roleId_idx`(`roleId`),
    INDEX `role_permission_permissionId_idx`(`permissionId`),
    UNIQUE INDEX `role_permission_roleId_permissionId_key`(`roleId`, `permissionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_role` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `roleId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `user_role_userId_idx`(`userId`),
    INDEX `user_role_roleId_idx`(`roleId`),
    UNIQUE INDEX `user_role_userId_roleId_key`(`userId`, `roleId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vendor_payment` (
    `id` VARCHAR(191) NOT NULL,
    `paymentDate` DATETIME(3) NOT NULL,
    `amount` DECIMAL(65, 30) NOT NULL,
    `currencyCode` VARCHAR(3) NOT NULL DEFAULT 'ETB',
    `vendorId` VARCHAR(191) NOT NULL,
    `billId` VARCHAR(191) NULL,
    `description` TEXT NULL,
    `reference` VARCHAR(100) NULL,
    `companyId` VARCHAR(191) NULL,
    `journalEntryId` VARCHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `vendor_payment_companyId_idx`(`companyId`),
    INDEX `vendor_payment_vendorId_idx`(`vendorId`),
    INDEX `vendor_payment_billId_idx`(`billId`),
    INDEX `vendor_payment_paymentDate_idx`(`paymentDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pipeline` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `value` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `probability` INTEGER NOT NULL DEFAULT 0,
    `stageId` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NULL,
    `companyId` VARCHAR(191) NULL,
    `expectedClosingDate` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `pipeline_companyId_idx`(`companyId`),
    INDEX `pipeline_stageId_idx`(`stageId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pipeline_stage` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `order` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trade_shipment` (
    `id` VARCHAR(191) NOT NULL,
    `direction` VARCHAR(10) NOT NULL,
    `referenceNo` VARCHAR(100) NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    `hsCode` VARCHAR(20) NULL,
    `hsDescription` VARCHAR(300) NULL,
    `goodsDescription` TEXT NULL,
    `originCountry` VARCHAR(100) NULL,
    `destinationCountry` VARCHAR(100) NULL,
    `portOfLoading` VARCHAR(100) NULL,
    `portOfDischarge` VARCHAR(100) NULL,
    `incoterms` VARCHAR(10) NULL,
    `invoiceValue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `currencyCode` VARCHAR(3) NOT NULL DEFAULT 'USD',
    `customsDuty` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `importVat` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `exciseDuty` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `withholdingTax` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalTaxes` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `inspectionLane` VARCHAR(10) NULL,
    `eswDeclarationNo` VARCHAR(100) NULL,
    `billOfLadingNo` VARCHAR(100) NULL,
    `eta` DATETIME(3) NULL,
    `ata` DATETIME(3) NULL,
    `clearedAt` DATETIME(3) NULL,
    `releasedAt` DATETIME(3) NULL,
    `companyId` VARCHAR(191) NULL,
    `createdBy` VARCHAR(100) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `trade_shipment_referenceNo_key`(`referenceNo`),
    INDEX `trade_shipment_companyId_idx`(`companyId`),
    INDEX `trade_shipment_status_idx`(`status`),
    INDEX `trade_shipment_direction_idx`(`direction`),
    INDEX `trade_shipment_hsCode_idx`(`hsCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trade_shipment_step` (
    `id` VARCHAR(191) NOT NULL,
    `shipmentId` VARCHAR(191) NOT NULL,
    `stepKey` VARCHAR(50) NOT NULL,
    `stepLabel` VARCHAR(200) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `completedAt` DATETIME(3) NULL,
    `completedBy` VARCHAR(100) NULL,
    `notes` TEXT NULL,
    `metadata` LONGTEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `trade_shipment_step_shipmentId_idx`(`shipmentId`),
    INDEX `trade_shipment_step_stepKey_idx`(`stepKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trade_document` (
    `id` VARCHAR(191) NOT NULL,
    `shipmentId` VARCHAR(191) NOT NULL,
    `docType` VARCHAR(50) NOT NULL,
    `fileName` VARCHAR(255) NOT NULL,
    `mimeType` VARCHAR(100) NULL,
    `fileSize` INTEGER NULL,
    `fileData` LONGTEXT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `verifiedAt` DATETIME(3) NULL,
    `verifiedBy` VARCHAR(100) NULL,
    `notes` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `trade_document_shipmentId_idx`(`shipmentId`),
    INDEX `trade_document_docType_idx`(`docType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `forex_approval` (
    `id` VARCHAR(191) NOT NULL,
    `shipmentId` VARCHAR(191) NOT NULL,
    `bankName` VARCHAR(200) NOT NULL,
    `applicationDate` DATETIME(3) NULL,
    `approvalDate` DATETIME(3) NULL,
    `approvalRef` VARCHAR(100) NULL,
    `foreignCurrency` VARCHAR(3) NOT NULL DEFAULT 'USD',
    `foreignAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `etbEquivalent` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `exchangeRate` DECIMAL(10, 6) NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `forex_approval_shipmentId_idx`(`shipmentId`),
    INDEX `forex_approval_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trade_license` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `licenseType` VARCHAR(100) NOT NULL,
    `licenseNumber` VARCHAR(100) NOT NULL,
    `issuingAuthority` VARCHAR(200) NULL,
    `issuedDate` DATETIME(3) NULL,
    `expiryDate` DATETIME(3) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `trade_license_licenseNumber_key`(`licenseNumber`),
    INDEX `trade_license_companyId_idx`(`companyId`),
    INDEX `trade_license_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `proforma_invoice` (
    `id` VARCHAR(191) NOT NULL,
    `proformaNumber` VARCHAR(100) NOT NULL,
    `shipmentId` VARCHAR(191) NULL,
    `supplierName` VARCHAR(300) NOT NULL,
    `supplierCountry` VARCHAR(100) NULL,
    `buyerName` VARCHAR(300) NOT NULL,
    `issueDate` DATETIME(3) NOT NULL,
    `validUntil` DATETIME(3) NULL,
    `totalValue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `currencyCode` VARCHAR(3) NOT NULL DEFAULT 'USD',
    `incoterms` VARCHAR(10) NULL,
    `paymentTerms` VARCHAR(100) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `lineItemsJson` LONGTEXT NULL,
    `companyId` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `proforma_invoice_proformaNumber_key`(`proformaNumber`),
    INDEX `proforma_invoice_companyId_idx`(`companyId`),
    INDEX `proforma_invoice_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_task` (
    `id` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `milestoneId` VARCHAR(191) NULL,
    `title` VARCHAR(300) NOT NULL,
    `description` TEXT NULL,
    `status` ENUM('TODO', 'IN_PROGRESS', 'REVIEW', 'DONE', 'CANCELLED') NOT NULL DEFAULT 'TODO',
    `priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT') NOT NULL DEFAULT 'MEDIUM',
    `assignedTo` VARCHAR(200) NULL,
    `dueDate` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `estimatedHours` DECIMAL(8, 2) NULL,
    `actualHours` DECIMAL(8, 2) NULL,
    `billingStyle` ENUM('HOURLY', 'FIXED', 'TASK') NOT NULL DEFAULT 'HOURLY',
    `fixedRate` DECIMAL(12, 2) NULL,
    `profitMargin` INTEGER NULL,
    `companyId` VARCHAR(191) NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `project_task_projectId_idx`(`projectId`),
    INDEX `project_task_milestoneId_idx`(`milestoneId`),
    INDEX `project_task_status_idx`(`status`),
    INDEX `project_task_assignedTo_idx`(`assignedTo`),
    INDEX `project_task_billingStyle_idx`(`billingStyle`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_milestone` (
    `id` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(300) NOT NULL,
    `description` TEXT NULL,
    `dueDate` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `progress` INTEGER NULL DEFAULT 0,
    `budget` DECIMAL(18, 2) NULL,
    `spent` DECIMAL(18, 2) NULL,
    `companyId` VARCHAR(191) NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `project_milestone_projectId_idx`(`projectId`),
    INDEX `project_milestone_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_timesheet` (
    `id` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(191) NULL,
    `employeeName` VARCHAR(200) NULL,
    `userId` VARCHAR(100) NULL,
    `date` DATETIME(3) NOT NULL,
    `hours` DECIMAL(6, 2) NOT NULL,
    `description` TEXT NULL,
    `billable` BOOLEAN NOT NULL DEFAULT true,
    `hourlyRate` DECIMAL(12, 2) NULL,
    `companyId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `project_timesheet_projectId_idx`(`projectId`),
    INDEX `project_timesheet_taskId_idx`(`taskId`),
    INDEX `project_timesheet_date_idx`(`date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_activity` (
    `id` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(191) NULL,
    `milestoneId` VARCHAR(191) NULL,
    `activityType` VARCHAR(50) NOT NULL,
    `title` VARCHAR(300) NULL,
    `description` TEXT NULL,
    `delta` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `companyId` VARCHAR(191) NULL,

    INDEX `project_activity_projectId_idx`(`projectId`),
    INDEX `project_activity_taskId_idx`(`taskId`),
    INDEX `project_activity_milestoneId_idx`(`milestoneId`),
    INDEX `project_activity_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_comment` (
    `id` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(191) NOT NULL,
    `parentId` VARCHAR(191) NULL,
    `body` TEXT NOT NULL,
    `authorName` VARCHAR(200) NULL,
    `authorId` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `milestoneId` VARCHAR(191) NULL,

    INDEX `project_comment_taskId_idx`(`taskId`),
    INDEX `project_comment_parentId_idx`(`parentId`),
    INDEX `project_comment_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_attachment` (
    `id` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(191) NOT NULL,
    `filename` VARCHAR(300) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `mimeType` VARCHAR(100) NULL,
    `size` BIGINT NULL,
    `uploadedBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `companyId` VARCHAR(191) NULL,
    `milestoneId` VARCHAR(191) NULL,

    INDEX `project_attachment_taskId_idx`(`taskId`),
    INDEX `project_attachment_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_timer` (
    `id` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(191) NOT NULL,
    `employeeName` VARCHAR(200) NULL,
    `userId` VARCHAR(100) NULL,
    `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `stoppedAt` DATETIME(3) NULL,
    `hours` DECIMAL(6, 2) NULL,
    `notes` TEXT NULL,
    `companyId` VARCHAR(191) NULL,

    INDEX `project_timer_projectId_idx`(`projectId`),
    INDEX `project_timer_taskId_idx`(`taskId`),
    INDEX `project_timer_userId_idx`(`userId`),
    INDEX `project_timer_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_financial_link` (
    `id` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(191) NULL,
    `linkType` VARCHAR(50) NOT NULL,
    `linkId` VARCHAR(100) NOT NULL,
    `linkNumber` VARCHAR(200) NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `currencyCode` VARCHAR(3) NOT NULL DEFAULT 'ETB',
    `direction` VARCHAR(10) NOT NULL DEFAULT 'IN',
    `linkDate` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `companyId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `project_financial_link_projectId_idx`(`projectId`),
    INDEX `project_financial_link_taskId_idx`(`taskId`),
    INDEX `project_financial_link_linkType_idx`(`linkType`),
    INDEX `project_financial_link_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `subscription_update` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `currentVersion` VARCHAR(50) NOT NULL,
    `latestVersion` VARCHAR(50) NOT NULL,
    `deploymentType` VARCHAR(20) NOT NULL DEFAULT 'CLOUD',
    `status` VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    `changelog` TEXT NULL,
    `downloadUrl` VARCHAR(500) NULL,
    `releaseNotesUrl` VARCHAR(500) NULL,
    `notifiedAt` DATETIME(3) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `subscription_update_companyId_idx`(`companyId`),
    INDEX `subscription_update_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `module_version` (
    `id` VARCHAR(191) NOT NULL,
    `moduleName` VARCHAR(100) NOT NULL,
    `version` VARCHAR(50) NOT NULL,
    `isCore` BOOLEAN NOT NULL DEFAULT false,
    `changelog` TEXT NULL,
    `downloadUrl` VARCHAR(500) NULL,
    `releasedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `module_version_moduleName_idx`(`moduleName`),
    UNIQUE INDEX `module_version_moduleName_version_key`(`moduleName`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `budget` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `accountId` VARCHAR(191) NULL,
    `name` VARCHAR(200) NULL,
    `category` VARCHAR(50) NULL,
    `year` INTEGER NOT NULL,
    `period` VARCHAR(7) NULL,
    `amount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `annualAmount` DECIMAL(18, 2) NULL,
    `actualAmount` DECIMAL(18, 2) NULL,
    `ytdActual` DECIMAL(18, 2) NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `budget_companyId_idx`(`companyId`),
    INDEX `budget_accountId_idx`(`accountId`),
    INDEX `budget_year_idx`(`year`),
    INDEX `budget_period_idx`(`period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cost_center` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `type` ENUM('COST', 'PROFIT', 'INVESTMENT') NOT NULL DEFAULT 'COST',
    `department` VARCHAR(200) NULL,
    `managerId` VARCHAR(191) NULL,
    `budget` DECIMAL(18, 2) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `cost_center_companyId_idx`(`companyId`),
    UNIQUE INDEX `cost_center_companyId_code_key`(`companyId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `property_record` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `propertyCode` VARCHAR(50) NOT NULL,
    `description` VARCHAR(500) NOT NULL,
    `address` VARCHAR(500) NOT NULL,
    `city` VARCHAR(100) NOT NULL,
    `subcity` VARCHAR(100) NULL,
    `woreda` VARCHAR(100) NULL,
    `kebele` VARCHAR(100) NULL,
    `propertyType` ENUM('URBAN_LAND', 'BUILDING', 'AGRICULTURAL_LAND', 'RENTAL_INCOME') NOT NULL,
    `useType` ENUM('RESIDENTIAL', 'COMMERCIAL', 'INDUSTRIAL', 'MIXED_USE', 'AGRICULTURAL') NOT NULL,
    `landAreaSqm` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `buildingAreaSqm` DECIMAL(18, 2) NULL,
    `yearBuilt` INTEGER NULL,
    `registrationNumber` VARCHAR(100) NULL,
    `titleDeedNumber` VARCHAR(100) NULL,
    `assessedValue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `marketValue` DECIMAL(18, 2) NULL,
    `annualTaxPayable` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `valuationMethod` ENUM('MARKET_VALUE', 'REPLACEMENT_COST', 'INCOME_CAPITALIZATION', 'AREA_BASED') NOT NULL DEFAULT 'MARKET_VALUE',
    `lastValuationDate` DATETIME(3) NULL,
    `nextValuationDate` DATETIME(3) NULL,
    `isExempt` BOOLEAN NOT NULL DEFAULT false,
    `exemptReason` VARCHAR(500) NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `property_record_companyId_idx`(`companyId`),
    INDEX `property_record_propertyType_idx`(`propertyType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `property_assessment` (
    `id` VARCHAR(191) NOT NULL,
    `propertyId` VARCHAR(191) NOT NULL,
    `period` VARCHAR(4) NOT NULL,
    `assessedValue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `taxRate` DECIMAL(8, 6) NOT NULL DEFAULT 0.01,
    `annualTaxDue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `penaltyAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalPayable` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'ASSESSED', 'NOTIFIED', 'PAID', 'OVERDUE', 'DISPUTED', 'EXEMPT') NOT NULL DEFAULT 'ASSESSED',
    `assessedBy` VARCHAR(191) NULL,
    `assessedAt` DATETIME(3) NULL,
    `dueDate` DATETIME(3) NOT NULL,
    `paidAt` DATETIME(3) NULL,
    `paymentReference` VARCHAR(200) NULL,
    `municipality` VARCHAR(100) NOT NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `property_assessment_propertyId_idx`(`propertyId`),
    INDEX `property_assessment_period_idx`(`period`),
    INDEX `property_assessment_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `excise_tax_record` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `period` VARCHAR(7) NOT NULL,
    `goodsCategory` VARCHAR(50) NOT NULL,
    `goodsDescription` VARCHAR(500) NOT NULL,
    `origin` ENUM('LOCAL', 'IMPORT') NOT NULL DEFAULT 'LOCAL',
    `quantity` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `unit` VARCHAR(20) NOT NULL DEFAULT 'units',
    `baseValue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `exciseRate` DECIMAL(8, 6) NULL,
    `specificRate` DECIMAL(18, 4) NULL,
    `exciseTaxDue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `vatOnExcise` DECIMAL(18, 2) NULL,
    `totalTaxDue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'PENDING', 'PAID', 'FILED', 'OVERDUE', 'EXEMPTED') NOT NULL DEFAULT 'DRAFT',
    `customsDeclarationNo` VARCHAR(100) NULL,
    `filedAt` DATETIME(3) NULL,
    `paidAt` DATETIME(3) NULL,
    `paymentReference` VARCHAR(200) NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `excise_tax_record_companyId_idx`(`companyId`),
    INDEX `excise_tax_record_period_idx`(`period`),
    INDEX `excise_tax_record_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `excise_tax_filing` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `period` VARCHAR(7) NOT NULL,
    `totalExciseDue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalPaid` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `penaltyAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'PENDING', 'PAID', 'FILED', 'OVERDUE', 'EXEMPTED') NOT NULL DEFAULT 'PENDING',
    `ercaReferenceNo` VARCHAR(100) NULL,
    `filedAt` DATETIME(3) NULL,
    `dueDate` DATETIME(3) NOT NULL,
    `recordCount` INTEGER NOT NULL DEFAULT 0,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `excise_tax_filing_companyId_idx`(`companyId`),
    INDEX `excise_tax_filing_period_idx`(`period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stamp_duty_record` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `documentType` VARCHAR(50) NOT NULL,
    `documentDescription` VARCHAR(500) NOT NULL,
    `documentDate` DATETIME(3) NOT NULL,
    `transactionValue` DECIMAL(18, 2) NULL,
    `stampDutyAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'PAID', 'EXEMPT', 'PENDING') NOT NULL DEFAULT 'DRAFT',
    `paymentDate` DATETIME(3) NULL,
    `paymentReference` VARCHAR(200) NULL,
    `municipality` VARCHAR(100) NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `stamp_duty_record_companyId_idx`(`companyId`),
    INDEX `stamp_duty_record_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gratuity_record` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `employeeId` VARCHAR(191) NULL,
    `employeeName` VARCHAR(200) NOT NULL,
    `monthlySalary` DECIMAL(18, 2) NOT NULL,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NOT NULL,
    `terminationType` ENUM('EMPLOYER_WITHOUT_CAUSE', 'FIXED_TERM_EXPIRY', 'MUTUAL_AGREEMENT', 'EMPLOYEE_FAULT', 'EMPLOYER_FAULT', 'RETIREMENT', 'INCAPACITY', 'DEATH') NOT NULL,
    `contractType` ENUM('INDEFINITE', 'FIXED_TERM', 'PIECE_RATE') NOT NULL DEFAULT 'INDEFINITE',
    `unusedLeaveDays` INTEGER NOT NULL DEFAULT 0,
    `noticePeriodGiven` BOOLEAN NOT NULL DEFAULT false,
    `yearsOfService` INTEGER NOT NULL DEFAULT 0,
    `dailyRate` DECIMAL(18, 2) NOT NULL,
    `basicSeverancePay` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `noticePay` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `unusedLeavePay` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalGratuity` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `paid` BOOLEAN NOT NULL DEFAULT false,
    `paidAt` DATETIME(3) NULL,
    `paymentReference` VARCHAR(200) NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `gratuity_record_companyId_idx`(`companyId`),
    INDEX `gratuity_record_employeeId_idx`(`employeeId`),
    INDEX `gratuity_record_paid_idx`(`paid`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wht_certificate` (
    `id` VARCHAR(191) NOT NULL,
    `certNo` VARCHAR(50) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `whtType` VARCHAR(20) NOT NULL DEFAULT 'GOODS',
    `issueDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `period` VARCHAR(7) NOT NULL,
    `agentName` VARCHAR(200) NOT NULL,
    `agentTin` VARCHAR(15) NULL,
    `supplierName` VARCHAR(200) NOT NULL,
    `supplierTin` VARCHAR(15) NULL,
    `grossAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `whtRate` DECIMAL(8, 6) NOT NULL DEFAULT 0.02,
    `whtAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `netPayable` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `billId` VARCHAR(36) NULL,
    `billReference` VARCHAR(100) NULL,
    `remitted` BOOLEAN NOT NULL DEFAULT false,
    `remittedAt` DATETIME(3) NULL,
    `ercaReference` VARCHAR(100) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `wht_certificate_certNo_key`(`certNo`),
    INDEX `wht_certificate_companyId_idx`(`companyId`),
    INDEX `wht_certificate_period_idx`(`period`),
    INDEX `wht_certificate_status_idx`(`status`),
    INDEX `wht_certificate_supplierTin_idx`(`supplierTin`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `paye_declaration` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `period` VARCHAR(7) NOT NULL,
    `employeeCount` INTEGER NOT NULL DEFAULT 0,
    `totalGrossSalary` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalPit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalEmpPension` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalEmpRPension` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalDrrf` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `netPayableErca` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `netPayablePfsa` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `dueDate` DATETIME(3) NULL,
    `submittedAt` DATETIME(3) NULL,
    `ercaReference` VARCHAR(100) NULL,
    `paidAt` DATETIME(3) NULL,
    `paymentReference` VARCHAR(200) NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `paye_declaration_companyId_idx`(`companyId`),
    INDEX `paye_declaration_period_idx`(`period`),
    INDEX `paye_declaration_status_idx`(`status`),
    UNIQUE INDEX `paye_declaration_companyId_period_key`(`companyId`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pension_remittance` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `period` VARCHAR(7) NOT NULL,
    `employeeCount` INTEGER NOT NULL DEFAULT 0,
    `totalInsurableEarnings` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `employeeContrib` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `employerContrib` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalContrib` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `dueDate` DATETIME(3) NULL,
    `submittedAt` DATETIME(3) NULL,
    `pfsaReference` VARCHAR(100) NULL,
    `paidAt` DATETIME(3) NULL,
    `paymentReference` VARCHAR(200) NULL,
    `bankName` VARCHAR(100) NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `pension_remittance_companyId_idx`(`companyId`),
    INDEX `pension_remittance_period_idx`(`period`),
    INDEX `pension_remittance_status_idx`(`status`),
    UNIQUE INDEX `pension_remittance_companyId_period_key`(`companyId`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `depreciation_schedule` (
    `id` VARCHAR(191) NOT NULL,
    `assetId` VARCHAR(36) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `period` VARCHAR(7) NOT NULL,
    `openingCarrying` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `depreciationAmt` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `closingCarrying` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `accumulatedDepr` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `method` VARCHAR(30) NOT NULL DEFAULT 'STRAIGHT_LINE',
    `journalEntryId` VARCHAR(36) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
    `notes` VARCHAR(300) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `depreciation_schedule_companyId_idx`(`companyId`),
    INDEX `depreciation_schedule_assetId_idx`(`assetId`),
    INDEX `depreciation_schedule_period_idx`(`period`),
    INDEX `depreciation_schedule_status_idx`(`status`),
    UNIQUE INDEX `depreciation_schedule_assetId_period_key`(`assetId`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `accrual_prepayment` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `type` VARCHAR(20) NOT NULL DEFAULT 'ACCRUAL',
    `description` VARCHAR(500) NOT NULL,
    `accountId` VARCHAR(36) NULL,
    `counterAccountId` VARCHAR(36) NULL,
    `amount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NOT NULL,
    `totalMonths` INTEGER NOT NULL DEFAULT 1,
    `amortisedMonths` INTEGER NOT NULL DEFAULT 0,
    `monthlyAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `remainingAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `accrual_prepayment_companyId_idx`(`companyId`),
    INDEX `accrual_prepayment_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `accrual_posting` (
    `id` VARCHAR(191) NOT NULL,
    `accrualId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `period` VARCHAR(7) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `journalEntryId` VARCHAR(36) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'POSTED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AccrualPosting_companyId_idx`(`companyId`),
    INDEX `accrual_posting_accrualId_idx`(`accrualId`),
    INDEX `accrual_posting_period_idx`(`period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_valuation_layer` (
    `id` VARCHAR(191) NOT NULL,
    `itemId` VARCHAR(36) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `warehouseId` VARCHAR(36) NULL,
    `transactionType` VARCHAR(20) NOT NULL DEFAULT 'RECEIPT',
    `valuationMethod` VARCHAR(10) NOT NULL DEFAULT 'AVCO',
    `date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `quantity` DECIMAL(18, 4) NOT NULL,
    `unitCost` DECIMAL(18, 4) NOT NULL,
    `totalCost` DECIMAL(18, 4) NOT NULL,
    `remainingQty` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `runningAvco` DECIMAL(18, 4) NULL,
    `runningQty` DECIMAL(18, 4) NULL,
    `runningValue` DECIMAL(18, 4) NULL,
    `reference` VARCHAR(100) NULL,
    `journalEntryId` VARCHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `stock_valuation_layer_itemId_idx`(`itemId`),
    INDEX `stock_valuation_layer_companyId_idx`(`companyId`),
    INDEX `stock_valuation_layer_date_idx`(`date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `intercompany_elimination` (
    `id` VARCHAR(191) NOT NULL,
    `fromCompanyId` VARCHAR(36) NOT NULL,
    `toCompanyId` VARCHAR(36) NOT NULL,
    `intercompanyTxId` VARCHAR(36) NULL,
    `period` VARCHAR(7) NOT NULL,
    `eliminationType` VARCHAR(20) NOT NULL DEFAULT 'RECEIVABLE',
    `amount` DECIMAL(18, 2) NOT NULL,
    `journalEntryId` VARCHAR(36) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `intercompany_elimination_fromCompanyId_idx`(`fromCompanyId`),
    INDEX `intercompany_elimination_toCompanyId_idx`(`toCompanyId`),
    INDEX `intercompany_elimination_period_idx`(`period`),
    INDEX `intercompany_elimination_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bank_payroll_export` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `period` VARCHAR(7) NOT NULL,
    `bankFormat` VARCHAR(20) NOT NULL DEFAULT 'GENERIC',
    `employeeCount` INTEGER NOT NULL DEFAULT 0,
    `totalAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `fileName` VARCHAR(255) NULL,
    `fileData` LONGTEXT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'GENERATED',
    `generatedBy` VARCHAR(100) NULL,
    `sentAt` DATETIME(3) NULL,
    `confirmedAt` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `bank_payroll_export_companyId_idx`(`companyId`),
    INDEX `bank_payroll_export_period_idx`(`period`),
    INDEX `bank_payroll_export_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `graduate_tax_employee` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `employeeId` VARCHAR(191) NULL,
    `employeeName` VARCHAR(200) NOT NULL,
    `employeeTin` VARCHAR(20) NULL,
    `institution` VARCHAR(300) NOT NULL,
    `institutionRef` VARCHAR(200) NULL,
    `totalOwed` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `monthlyDeduction` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalDeducted` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `balanceRemaining` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `deductionStartDate` DATETIME(3) NULL,
    `employmentEndDate` DATETIME(3) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `graduate_tax_employee_companyId_idx`(`companyId`),
    INDEX `graduate_tax_employee_employeeId_idx`(`employeeId`),
    INDEX `graduate_tax_employee_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `graduate_tax_deduction` (
    `id` VARCHAR(191) NOT NULL,
    `graduateTaxId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `period` VARCHAR(7) NOT NULL,
    `monthlySalary` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `deductionAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `ercaReference` VARCHAR(100) NULL,
    `remitted` BOOLEAN NOT NULL DEFAULT false,
    `remittedAt` DATETIME(3) NULL,
    `payrollRecordId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `graduate_tax_deduction_graduateTaxId_idx`(`graduateTaxId`),
    INDEX `graduate_tax_deduction_companyId_idx`(`companyId`),
    INDEX `graduate_tax_deduction_period_idx`(`period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `schedule_d_filing` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `taxType` VARCHAR(50) NOT NULL,
    `period` VARCHAR(7) NOT NULL,
    `recipientName` VARCHAR(255) NULL,
    `recipientTin` VARCHAR(20) NULL,
    `grossAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `taxRate` DECIMAL(8, 6) NOT NULL DEFAULT 0,
    `taxAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `netAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `acquisitionCost` DECIMAL(18, 2) NULL,
    `disposalProceeds` DECIMAL(18, 2) NULL,
    `capitalGain` DECIMAL(18, 2) NULL,
    `assetClass` VARCHAR(20) NULL,
    `withheldAtSource` BOOLEAN NOT NULL DEFAULT false,
    `ercaReference` VARCHAR(100) NULL,
    `dueDate` DATETIME(3) NULL,
    `filedAt` DATETIME(3) NULL,
    `paidAt` DATETIME(3) NULL,
    `paymentReference` VARCHAR(200) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `schedule_d_filing_companyId_idx`(`companyId`),
    INDEX `schedule_d_filing_taxType_idx`(`taxType`),
    INDEX `schedule_d_filing_period_idx`(`period`),
    INDEX `schedule_d_filing_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tax_loss_carryforward` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `lossYear` INTEGER NOT NULL,
    `lossAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `utilizedAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `remainingAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `expiryYear` INTEGER NOT NULL,
    `booksAudited` BOOLEAN NOT NULL DEFAULT false,
    `externalAuditor` VARCHAR(200) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `tax_loss_carryforward_companyId_idx`(`companyId`),
    INDEX `tax_loss_carryforward_status_idx`(`status`),
    UNIQUE INDEX `tax_loss_carryforward_companyId_lossYear_key`(`companyId`, `lossYear`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loss_utilization` (
    `id` VARCHAR(191) NOT NULL,
    `lossId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `utilizationYear` INTEGER NOT NULL,
    `amountUtilized` DECIMAL(18, 2) NOT NULL,
    `incomeTaxFilingId` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `loss_utilization_lossId_idx`(`lossId`),
    INDEX `loss_utilization_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `provisional_tax_payment` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `fiscalYear` INTEGER NOT NULL,
    `installmentType` VARCHAR(20) NOT NULL DEFAULT 'HALF_YEAR',
    `expectedAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `paidAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `paymentDate` DATETIME(3) NULL,
    `paymentReference` VARCHAR(200) NULL,
    `dueDate` DATETIME(3) NULL,
    `ercaReference` VARCHAR(100) NULL,
    `creditApplied` BOOLEAN NOT NULL DEFAULT false,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `provisional_tax_payment_companyId_idx`(`companyId`),
    INDEX `provisional_tax_payment_status_idx`(`status`),
    UNIQUE INDEX `provisional_tax_payment_companyId_fiscalYear_installmentType_key`(`companyId`, `fiscalYear`, `installmentType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `import_advance_tax` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `period` VARCHAR(7) NOT NULL,
    `importDeclarationNo` VARCHAR(100) NULL,
    `cifValue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `advanceTaxRate` DECIMAL(8, 6) NOT NULL DEFAULT 0.03,
    `advanceTaxPaid` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `paymentDate` DATETIME(3) NULL,
    `paymentReference` VARCHAR(200) NULL,
    `creditedAgainstBit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `refundPending` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `customsDeclaration` VARCHAR(200) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PAID',
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `import_advance_tax_companyId_idx`(`companyId`),
    INDEX `import_advance_tax_period_idx`(`period`),
    INDEX `import_advance_tax_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `foreign_tax_credit` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `taxYear` INTEGER NOT NULL,
    `foreignCountry` VARCHAR(100) NOT NULL,
    `foreignIncome` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `foreignTaxPaid` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `ethiopianTaxOnForeignIncome` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `creditAllowed` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `foreignTaxReceiptRef` VARCHAR(200) NULL,
    `receiptDate` DATETIME(3) NULL,
    `creditDeadline` DATETIME(3) NULL,
    `applied` BOOLEAN NOT NULL DEFAULT false,
    `appliedInFilingId` VARCHAR(191) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `foreign_tax_credit_companyId_idx`(`companyId`),
    INDEX `foreign_tax_credit_taxYear_idx`(`taxYear`),
    INDEX `foreign_tax_credit_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `thin_cap_monitor` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `taxYear` INTEGER NOT NULL,
    `averageDebt` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `averageEquity` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `debtToEquityRatio` DECIMAL(10, 4) NOT NULL DEFAULT 0,
    `thresholdRatio` DECIMAL(10, 4) NOT NULL DEFAULT 2.00,
    `exceedsThreshold` BOOLEAN NOT NULL DEFAULT false,
    `totalInterestExpense` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `armsLengthDebt` DECIMAL(18, 2) NULL,
    `disallowedInterest` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `allowedInterest` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `foreignControlled` BOOLEAN NOT NULL DEFAULT false,
    `assessedBy` VARCHAR(100) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `thin_cap_monitor_companyId_idx`(`companyId`),
    UNIQUE INDEX `thin_cap_monitor_companyId_taxYear_key`(`companyId`, `taxYear`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transfer_pricing_record` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `taxYear` INTEGER NOT NULL,
    `relatedPartyName` VARCHAR(255) NOT NULL,
    `relatedPartyCountry` VARCHAR(100) NULL,
    `relatedPartyTin` VARCHAR(30) NULL,
    `transactionType` VARCHAR(50) NOT NULL,
    `transactionAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `transferPrice` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `pricingMethod` VARCHAR(30) NULL,
    `armsLengthPrice` DECIMAL(18, 2) NULL,
    `adjustmentRequired` BOOLEAN NOT NULL DEFAULT false,
    `adjustmentAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `documentationRef` VARCHAR(500) NULL,
    `documentationStatus` VARCHAR(20) NOT NULL DEFAULT 'MISSING',
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `transfer_pricing_record_companyId_idx`(`companyId`),
    INDEX `transfer_pricing_record_taxYear_idx`(`taxYear`),
    INDEX `transfer_pricing_record_transactionType_idx`(`transactionType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tax_dispute_case` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `assessmentRef` VARCHAR(200) NULL,
    `assessmentType` VARCHAR(50) NOT NULL,
    `assessmentAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `disputedAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `undisputedPaid` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `currentStage` VARCHAR(30) NOT NULL DEFAULT 'REVIEW',
    `objectionFiledDate` DATETIME(3) NULL,
    `objectionDeadline` DATETIME(3) NULL,
    `reviewDecisionDate` DATETIME(3) NULL,
    `reviewDecisionOutcome` VARCHAR(200) NULL,
    `tacFiledDate` DATETIME(3) NULL,
    `tacDepositPaid` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `tacDecisionDate` DATETIME(3) NULL,
    `tacDecisionOutcome` VARCHAR(200) NULL,
    `highCourtFiledDate` DATETIME(3) NULL,
    `highCourtDepositPaid` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `highCourtDecisionDate` DATETIME(3) NULL,
    `highCourtDecisionOutcome` VARCHAR(200) NULL,
    `supremeCourtFiledDate` DATETIME(3) NULL,
    `supremeCourtDecision` VARCHAR(200) NULL,
    `finalOutcome` VARCHAR(200) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `tax_dispute_case_companyId_idx`(`companyId`),
    INDEX `tax_dispute_case_status_idx`(`status`),
    INDEX `tax_dispute_case_currentStage_idx`(`currentStage`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tax_clearance_request` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `purpose` VARCHAR(50) NOT NULL,
    `purposeDescription` VARCHAR(500) NULL,
    `requestDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `submittedToERCA` BOOLEAN NOT NULL DEFAULT false,
    `submittedDate` DATETIME(3) NULL,
    `clearanceRef` VARCHAR(100) NULL,
    `issueDate` DATETIME(3) NULL,
    `validUntil` DATETIME(3) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'REQUESTED',
    `rejectionReason` VARCHAR(500) NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `tax_clearance_request_companyId_idx`(`companyId`),
    INDEX `tax_clearance_request_status_idx`(`status`),
    INDEX `tax_clearance_request_purpose_idx`(`purpose`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `net_tax_payable_report` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `period` VARCHAR(7) NOT NULL,
    `reportType` VARCHAR(10) NOT NULL DEFAULT 'MONTHLY',
    `vatOutputCollected` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `vatInputClaimable` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `vatNetPayable` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totGoodsPayable` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totServicesPayable` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totNetPayable` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `whtOnGoods` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `whtOnServices` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `whtOnDividends` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `whtOnInterest` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `whtOnNonResident` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `whtTotalToRemit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `payePitWithheld` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `payeDrrf` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `payeNetPayableErca` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `pensionEmployee` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `pensionEmployer` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `pensionTotalPfsa` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `graduateTaxDeducted` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `graduateTaxToRemit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `exciseTaxDue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `stampDutyDue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `scheduleDDividend` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `scheduleDInterest` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `scheduleDCapitalGains` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `scheduleDRoyalties` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `scheduleDOther` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `scheduleDTotal` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `drrfLevyDue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `bitProvisionalDue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `bitProvisionalPaid` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `grandTotalPayable` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `grandTotalPaid` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `grandTotalOutstanding` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `generatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finalisedAt` DATETIME(3) NULL,
    `submittedAt` DATETIME(3) NULL,
    `ercaReferenceNo` VARCHAR(100) NULL,
    `notes` TEXT NULL,
    `generatedBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `net_tax_payable_report_companyId_idx`(`companyId`),
    INDEX `net_tax_payable_report_period_idx`(`period`),
    INDEX `net_tax_payable_report_status_idx`(`status`),
    UNIQUE INDEX `net_tax_payable_report_companyId_period_reportType_key`(`companyId`, `period`, `reportType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `srm_device` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `deviceSerialNo` VARCHAR(100) NOT NULL,
    `deviceModel` VARCHAR(100) NOT NULL,
    `tassDeviceId` VARCHAR(100) NULL,
    `registrationCode` VARCHAR(100) NULL,
    `tin` VARCHAR(20) NOT NULL,
    `businessAddress` VARCHAR(500) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `lastZReportDate` DATETIME(3) NULL,
    `lastXReportDate` DATETIME(3) NULL,
    `fiscalMemoryUsedPct` DECIMAL(5, 2) NULL,
    `serviceContractRef` VARCHAR(200) NULL,
    `serviceContractExpiry` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `registeredAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `srm_device_deviceSerialNo_key`(`deviceSerialNo`),
    INDEX `srm_device_companyId_idx`(`companyId`),
    INDEX `srm_device_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customs_declaration` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `sadNumber` VARCHAR(50) NULL,
    `declarationType` VARCHAR(20) NOT NULL DEFAULT 'IMPORT',
    `eSadReference` VARCHAR(100) NULL,
    `shipmentId` VARCHAR(36) NULL,
    `importerExporterName` VARCHAR(255) NOT NULL,
    `importerTin` VARCHAR(20) NULL,
    `originCountry` VARCHAR(3) NULL,
    `destinationCountry` VARCHAR(3) NULL,
    `portOfEntry` VARCHAR(100) NULL,
    `declarationDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `hsCode` VARCHAR(10) NULL,
    `hsDescription` VARCHAR(500) NULL,
    `goodsDescription` VARCHAR(500) NULL,
    `quantity` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `unit` VARCHAR(30) NULL,
    `cifValueUsd` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `cifValueEtb` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `exchangeRate` DECIMAL(10, 4) NOT NULL DEFAULT 1,
    `customsDutyRate` DECIMAL(8, 6) NOT NULL DEFAULT 0,
    `customsDutyAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `exciseDutyAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `surtaxAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `vatOnImportAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalTaxBurden` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `advanceBitAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `comesaPreferential` BOOLEAN NOT NULL DEFAULT false,
    `isCapitalGoods` BOOLEAN NOT NULL DEFAULT false,
    `paymentReference` VARCHAR(200) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `assessedAt` DATETIME(3) NULL,
    `paidAt` DATETIME(3) NULL,
    `clearedAt` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `customs_declaration_companyId_idx`(`companyId`),
    INDEX `customs_declaration_declarationType_idx`(`declarationType`),
    INDEX `customs_declaration_status_idx`(`status`),
    INDEX `customs_declaration_hsCode_idx`(`hsCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cargo_manifest` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `vehicleRef` VARCHAR(100) NOT NULL,
    `transportMode` VARCHAR(10) NOT NULL DEFAULT 'SEA',
    `portOfArrival` VARCHAR(100) NULL,
    `arrivalDate` DATETIME(3) NULL,
    `eManifestRef` VARCHAR(100) NULL,
    `totalBillsOfLading` INTEGER NOT NULL DEFAULT 0,
    `totalWeight` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `totalVolume` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `submittedAt` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cargo_manifest_companyId_idx`(`companyId`),
    INDEX `cargo_manifest_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `hs_tariff_entry` (
    `id` VARCHAR(191) NOT NULL,
    `hsCode` VARCHAR(10) NOT NULL,
    `hsDescription` VARCHAR(500) NOT NULL,
    `chapter` VARCHAR(2) NOT NULL,
    `heading` VARCHAR(4) NOT NULL,
    `standardRate` DECIMAL(8, 6) NOT NULL DEFAULT 0,
    `comesaRate` DECIMAL(8, 6) NOT NULL DEFAULT 0,
    `exciseRate` DECIMAL(8, 6) NULL,
    `surtaxApplies` BOOLEAN NOT NULL DEFAULT true,
    `isCapitalGoods` BOOLEAN NOT NULL DEFAULT false,
    `restricted` BOOLEAN NOT NULL DEFAULT false,
    `restrictionNote` VARCHAR(500) NULL,
    `lastSyncedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `hs_tariff_entry_hsCode_key`(`hsCode`),
    INDEX `hs_tariff_entry_chapter_idx`(`chapter`),
    INDEX `hs_tariff_entry_heading_idx`(`heading`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `portal_submission_log` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `portalCode` VARCHAR(20) NOT NULL,
    `submissionType` VARCHAR(50) NOT NULL,
    `period` VARCHAR(10) NULL,
    `payload` LONGTEXT NULL,
    `response` LONGTEXT NULL,
    `portalReference` VARCHAR(200) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `submissionMode` VARCHAR(10) NOT NULL DEFAULT 'sandbox',
    `attemptCount` INTEGER NOT NULL DEFAULT 0,
    `lastAttemptAt` DATETIME(3) NULL,
    `nextRetryAt` DATETIME(3) NULL,
    `errorMessage` VARCHAR(1000) NULL,
    `submittedBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `portal_submission_log_companyId_idx`(`companyId`),
    INDEX `portal_submission_log_portalCode_idx`(`portalCode`),
    INDEX `portal_submission_log_status_idx`(`status`),
    INDEX `portal_submission_log_submissionType_idx`(`submissionType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `offline_invoice_queue` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `invoiceData` LONGTEXT NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `deviceId` VARCHAR(100) NULL,
    `fiscalYear` VARCHAR(10) NULL,
    `sequenceNumber` INTEGER NULL,
    `syncAttempts` INTEGER NOT NULL DEFAULT 0,
    `lastSyncAttempt` DATETIME(3) NULL,
    `syncError` VARCHAR(1000) NULL,
    `syncedAt` DATETIME(3) NULL,
    `invoiceId` VARCHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `operationType` VARCHAR(50) NULL,
    `documentReference` VARCHAR(255) NULL,
    `checksum` VARCHAR(100) NULL,
    `idempotencyKey` VARCHAR(255) NULL,
    `engineSource` VARCHAR(20) NULL,
    `expiresAt` DATETIME(3) NULL,
    `retryCount` INTEGER NOT NULL DEFAULT 0,
    `lastError` VARCHAR(1000) NULL,

    UNIQUE INDEX `offline_invoice_queue_idempotencyKey_key`(`idempotencyKey`),
    INDEX `offline_invoice_queue_companyId_idx`(`companyId`),
    INDEX `offline_invoice_queue_status_idx`(`status`),
    INDEX `offline_invoice_queue_deviceId_idx`(`deviceId`),
    INDEX `offline_invoice_queue_fiscalYear_idx`(`fiscalYear`),
    INDEX `offline_invoice_queue_syncedAt_idx`(`syncedAt`),
    INDEX `offline_invoice_queue_operationType_idx`(`operationType`),
    INDEX `offline_invoice_queue_checksum_idx`(`checksum`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `doc_article` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(200) NOT NULL,
    `title` VARCHAR(300) NOT NULL,
    `category` VARCHAR(50) NOT NULL,
    `subcategory` VARCHAR(100) NULL,
    `summary` TEXT NULL,
    `content` LONGTEXT NOT NULL,
    `tags` TEXT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isPublished` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `doc_article_slug_key`(`slug`),
    INDEX `doc_article_category_idx`(`category`),
    INDEX `doc_article_subcategory_idx`(`subcategory`),
    INDEX `doc_article_isPublished_idx`(`isPublished`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `company_tax_profile` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `tin` VARCHAR(20) NOT NULL,
    `vatNumber` VARCHAR(30) NULL,
    `srmDeviceSerial` VARCHAR(50) NULL,
    `aabeFramework` VARCHAR(20) NOT NULL DEFAULT 'EFRS_SMALL',
    `isPie` BOOLEAN NOT NULL DEFAULT false,
    `annualTurnoverEtb` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `sector` VARCHAR(50) NOT NULL DEFAULT 'OTHER',
    `entityType` VARCHAR(25) NOT NULL DEFAULT 'PLC',
    `vatTotBand` VARCHAR(1) NOT NULL DEFAULT 'C',
    `incomeTaxSchedule` VARCHAR(1) NOT NULL DEFAULT 'C',
    `isVatRegistered` BOOLEAN NOT NULL DEFAULT false,
    `isTotApplicable` BOOLEAN NOT NULL DEFAULT true,
    `activeTaxes` LONGTEXT NOT NULL,
    `rateOverrides` TEXT NULL,
    `fiscalYearStartMonth` INTEGER NOT NULL DEFAULT 7,
    `vatFilingDay` INTEGER NOT NULL DEFAULT 30,
    `pitFilingDay` INTEGER NOT NULL DEFAULT 30,
    `drrfFilingDay` INTEGER NOT NULL DEFAULT 15,
    `bitDeadlineMonth` INTEGER NOT NULL DEFAULT 11,
    `bitDeadlineDay` INTEGER NOT NULL DEFAULT 7,
    `enableDeferredTax` BOOLEAN NOT NULL DEFAULT false,
    `deferredTaxRate` DECIMAL(65, 30) NOT NULL DEFAULT 0.3000,
    `poolCat1` DECIMAL(65, 30) NOT NULL DEFAULT 0.2500,
    `poolCat2` DECIMAL(65, 30) NOT NULL DEFAULT 0.2000,
    `poolCat3` DECIMAL(65, 30) NOT NULL DEFAULT 0.1500,
    `poolCat4` DECIMAL(65, 30) NOT NULL DEFAULT 0.1000,
    `materialityThresholdEtb` DECIMAL(65, 30) NOT NULL DEFAULT 5000,
    `roundingMethod` VARCHAR(10) NOT NULL DEFAULT 'HALF_UP',
    `etaxAutoSubmit` BOOLEAN NOT NULL DEFAULT false,
    `srmIntegrated` BOOLEAN NOT NULL DEFAULT false,
    `cbeReconciliation` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `company_tax_profile_companyId_key`(`companyId`),
    INDEX `company_tax_profile_vatTotBand_incomeTaxSchedule_idx`(`vatTotBand`, `incomeTaxSchedule`),
    INDEX `company_tax_profile_sector_idx`(`sector`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tax_rule` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `label` VARCHAR(60) NOT NULL,
    `rate` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `specificRateEtb` DECIMAL(12, 4) NULL,
    `thresholdEtb` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `annualTurnoverThresholdEtb` DECIMAL(65, 30) NULL,
    `direction` VARCHAR(6) NOT NULL DEFAULT 'BOTH',
    `ias12Treatment` VARCHAR(20) NOT NULL,
    `ifrs18Category` VARCHAR(15) NOT NULL DEFAULT 'OPERATING',
    `glDebitCode` VARCHAR(10) NOT NULL,
    `glCreditCode` VARCHAR(10) NOT NULL,
    `glDebitName` VARCHAR(120) NOT NULL,
    `glCreditName` VARCHAR(120) NOT NULL,
    `frequency` VARCHAR(20) NOT NULL,
    `deadline` VARCHAR(200) NOT NULL,
    `portal` VARCHAR(15) NOT NULL DEFAULT 'ETAX',
    `automation` VARCHAR(10) NOT NULL DEFAULT 'MANUAL',
    `proclamation` VARCHAR(300) NOT NULL,
    `enabledDefault` BOOLEAN NOT NULL DEFAULT true,
    `overridable` BOOLEAN NOT NULL DEFAULT true,
    `notes` TEXT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `tax_rule_code_key`(`code`),
    INDEX `tax_rule_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sector_tax_override` (
    `id` VARCHAR(191) NOT NULL,
    `sector` VARCHAR(50) NOT NULL,
    `taxCode` VARCHAR(30) NOT NULL,
    `rateOverride` DECIMAL(65, 30) NULL,
    `exempt` BOOLEAN NOT NULL DEFAULT false,
    `conditionText` VARCHAR(500) NOT NULL,
    `authority` VARCHAR(300) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `sector_tax_override_sector_taxCode_idx`(`sector`, `taxCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tax_gl_account` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(10) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `type` VARCHAR(10) NOT NULL,
    `normalBalance` VARCHAR(6) NOT NULL,
    `ifrs18Category` VARCHAR(15) NULL,
    `ias12Treatment` VARCHAR(20) NULL,
    `description` TEXT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `tax_gl_account_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `contract_snapshot` (
    `id` VARCHAR(191) NOT NULL,
    `contractRef` VARCHAR(191) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `companyId` VARCHAR(191) NOT NULL,
    `invoiceId` VARCHAR(191) NULL,
    `transactionPrice` DECIMAL(15, 2) NOT NULL,
    `snapshotJson` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `contract_snapshot_contractRef_companyId_idx`(`contractRef`, `companyId`),
    INDEX `contract_snapshot_invoiceId_idx`(`invoiceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `performance_obligation` (
    `id` VARCHAR(191) NOT NULL,
    `snapshotId` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NOT NULL,
    `sspAmount` DECIMAL(15, 2) NOT NULL,
    `allocatedAmount` DECIMAL(15, 2) NOT NULL,
    `satisfactionBasis` ENUM('POINT_IN_TIME', 'OVER_TIME_COST', 'OVER_TIME_OUTPUT') NOT NULL,
    `isDistinct` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('UNSATISFIED', 'PARTIALLY_SATISFIED', 'SATISFIED') NOT NULL DEFAULT 'UNSATISFIED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `performance_obligation_snapshotId_idx`(`snapshotId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `revenue_allocation` (
    `id` VARCHAR(191) NOT NULL,
    `snapshotId` VARCHAR(191) NOT NULL,
    `obligationId` VARCHAR(191) NOT NULL,
    `sspBasis` VARCHAR(191) NOT NULL,
    `totalSsp` DECIMAL(15, 2) NOT NULL,
    `allocatedAmount` DECIMAL(15, 2) NOT NULL,
    `allocationMethod` VARCHAR(191) NOT NULL DEFAULT 'PROPORTIONAL_SSP',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `revenue_allocation_snapshotId_idx`(`snapshotId`),
    INDEX `revenue_allocation_obligationId_idx`(`obligationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recognition_schedule_row` (
    `id` VARCHAR(191) NOT NULL,
    `snapshotId` VARCHAR(191) NOT NULL,
    `obligationId` VARCHAR(191) NOT NULL,
    `allocationId` VARCHAR(191) NOT NULL,
    `period` VARCHAR(191) NOT NULL,
    `scheduledAmount` DECIMAL(15, 2) NOT NULL,
    `recognisedAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `deferredAmount` DECIMAL(15, 2) NOT NULL,
    `status` ENUM('PENDING', 'RECOGNISED', 'DEFERRED', 'REVERSED') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `recognition_schedule_row_period_status_idx`(`period`, `status`),
    UNIQUE INDEX `recognition_schedule_row_snapshotId_obligationId_period_key`(`snapshotId`, `obligationId`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ifrs_gl_journal` (
    `id` VARCHAR(191) NOT NULL,
    `standard` ENUM('IFRS15', 'IFRS16', 'IAS38') NOT NULL,
    `journalEntryId` VARCHAR(191) NOT NULL,
    `contractVersionSnapshotId` VARCHAR(191) NULL,
    `allocationTableId` VARCHAR(191) NULL,
    `scheduleRowId` VARCHAR(191) NULL,
    `sourceEventId` VARCHAR(191) NULL,
    `sourceEventType` VARCHAR(191) NULL,
    `leaseId` VARCHAR(191) NULL,
    `softwareAssetId` VARCHAR(191) NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ifrs_gl_journal_journalEntryId_idx`(`journalEntryId`),
    INDEX `ifrs_gl_journal_leaseId_idx`(`leaseId`),
    INDEX `ifrs_gl_journal_softwareAssetId_idx`(`softwareAssetId`),
    INDEX `ifrs_gl_journal_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lease_modification` (
    `id` VARCHAR(191) NOT NULL,
    `leaseId` VARCHAR(191) NOT NULL,
    `effectiveDate` DATETIME(3) NOT NULL,
    `modificationType` ENUM('SCOPE_INCREASE', 'SCOPE_DECREASE', 'RATE_CHANGE', 'TERM_CHANGE', 'SEPARATE_NEW_LEASE') NOT NULL,
    `classificationRationale` VARCHAR(191) NOT NULL,
    `oldLiability` DECIMAL(15, 2) NOT NULL,
    `newLiability` DECIMAL(15, 2) NOT NULL,
    `oldRouAsset` DECIMAL(15, 2) NOT NULL,
    `newRouAsset` DECIMAL(15, 2) NOT NULL,
    `approverId` VARCHAR(191) NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `lease_modification_leaseId_idx`(`leaseId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `remeasurement_journal` (
    `id` VARCHAR(191) NOT NULL,
    `modificationId` VARCHAR(191) NOT NULL,
    `journalEntryId` VARCHAR(191) NOT NULL,
    `liabilityDelta` DECIMAL(15, 2) NOT NULL,
    `rouAssetDelta` DECIMAL(15, 2) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `remeasurement_journal_modificationId_idx`(`modificationId`),
    INDEX `remeasurement_journal_journalEntryId_idx`(`journalEntryId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `software_asset` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `phase` ENUM('RESEARCH', 'DEVELOPMENT', 'POST_IMPLEMENTATION') NOT NULL,
    `cost` DECIMAL(15, 2) NOT NULL,
    `usefulLifeMonths` INTEGER NOT NULL,
    `amortizationStartDate` DATETIME(3) NOT NULL,
    `carryingAmount` DECIMAL(15, 2) NOT NULL,
    `status` ENUM('ACTIVE', 'FULLY_AMORTIZED', 'IMPAIRED') NOT NULL DEFAULT 'ACTIVE',
    `companyId` VARCHAR(191) NOT NULL,
    `createdBy` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `software_asset_companyId_status_idx`(`companyId`, `status`),
    UNIQUE INDEX `software_asset_code_companyId_key`(`code`, `companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `software_work_item` (
    `id` VARCHAR(191) NOT NULL,
    `assetId` VARCHAR(191) NULL,
    `description` VARCHAR(191) NOT NULL,
    `phase` ENUM('RESEARCH', 'DEVELOPMENT', 'CONFIGURATION', 'CUSTOMIZATION') NOT NULL,
    `cost` DECIMAL(15, 2) NOT NULL,
    `classificationStatus` ENUM('PENDING', 'CAPITALIZE', 'EXPENSE') NOT NULL DEFAULT 'PENDING',
    `evidenceRefs` JSON NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `software_work_item_companyId_classificationStatus_idx`(`companyId`, `classificationStatus`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `capitalization_decision` (
    `id` VARCHAR(191) NOT NULL,
    `workItemId` VARCHAR(191) NOT NULL,
    `approverId` VARCHAR(191) NOT NULL,
    `reasonCode` VARCHAR(191) NOT NULL,
    `evidenceRefs` JSON NOT NULL,
    `status` ENUM('APPROVED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
    `decidedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `capitalization_decision_workItemId_key`(`workItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `software_amortization_row` (
    `id` VARCHAR(191) NOT NULL,
    `softwareAssetId` VARCHAR(191) NOT NULL,
    `period` VARCHAR(191) NOT NULL,
    `openingCarrying` DECIMAL(15, 2) NOT NULL,
    `amortizationCharge` DECIMAL(15, 2) NOT NULL,
    `closingCarrying` DECIMAL(15, 2) NOT NULL,
    `journalEntryId` VARCHAR(191) NULL,
    `status` ENUM('SCHEDULED', 'POSTED') NOT NULL DEFAULT 'SCHEDULED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `software_amortization_row_period_status_idx`(`period`, `status`),
    UNIQUE INDEX `software_amortization_row_softwareAssetId_period_key`(`softwareAssetId`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `peachtree_projection_journal` (
    `id` VARCHAR(191) NOT NULL,
    `canonicalJournalEntryId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `projectionEngine` ENUM('PEACHTREE', 'SIGTAX', 'IFRS') NOT NULL DEFAULT 'PEACHTREE',
    `adjustedDebit` DECIMAL(15, 2) NOT NULL,
    `adjustedCredit` DECIMAL(15, 2) NOT NULL,
    `reconciliationAdjustmentCode` ENUM('NON_DEDUCTIBLE_EXPENSE', 'LEASE_ROU', 'IFRS15_ADJ', 'IFRS16_ADJ', 'IAS38_ADJ', 'INTERCO_ELIMINATION', 'TAX_TIMING_DIFF', 'DEFERRED_TAX', 'NCI_ALLOCATION', 'DEFAULT') NOT NULL DEFAULT 'DEFAULT',
    `reconciledAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `peachtree_projection_journal_canonicalJournalEntryId_idx`(`canonicalJournalEntryId`),
    INDEX `peachtree_projection_journal_companyId_idx`(`companyId`),
    INDEX `peachtree_projection_journal_reconciledAt_idx`(`reconciledAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sigtax_projection_journal` (
    `id` VARCHAR(191) NOT NULL,
    `canonicalJournalEntryId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `projectionEngine` ENUM('PEACHTREE', 'SIGTAX', 'IFRS') NOT NULL DEFAULT 'SIGTAX',
    `adjustedDebit` DECIMAL(15, 2) NOT NULL,
    `adjustedCredit` DECIMAL(15, 2) NOT NULL,
    `reconciliationAdjustmentCode` ENUM('NON_DEDUCTIBLE_EXPENSE', 'LEASE_ROU', 'IFRS15_ADJ', 'IFRS16_ADJ', 'IAS38_ADJ', 'INTERCO_ELIMINATION', 'TAX_TIMING_DIFF', 'DEFERRED_TAX', 'NCI_ALLOCATION', 'DEFAULT') NOT NULL DEFAULT 'DEFAULT',
    `reconciledAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `sigtax_projection_journal_canonicalJournalEntryId_idx`(`canonicalJournalEntryId`),
    INDEX `sigtax_projection_journal_companyId_idx`(`companyId`),
    INDEX `sigtax_projection_journal_reconciledAt_idx`(`reconciledAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ifrs_reporting_balance` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `accountCode` VARCHAR(191) NOT NULL,
    `accountName` VARCHAR(191) NOT NULL,
    `accountType` VARCHAR(191) NOT NULL,
    `period` VARCHAR(191) NOT NULL,
    `openingBalance` DECIMAL(15, 2) NOT NULL,
    `periodDebit` DECIMAL(15, 2) NOT NULL,
    `periodCredit` DECIMAL(15, 2) NOT NULL,
    `closingBalance` DECIMAL(15, 2) NOT NULL,
    `projectionEngine` ENUM('PEACHTREE', 'SIGTAX', 'IFRS') NOT NULL DEFAULT 'IFRS',
    `reconciledAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ifrs_reporting_balance_companyId_period_idx`(`companyId`, `period`),
    UNIQUE INDEX `ifrs_reporting_balance_companyId_accountCode_period_key`(`companyId`, `accountCode`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `device_control_policy` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `category` ENUM('ENCRYPTION', 'APP_PERMISSION', 'NETWORK_POLICY', 'ENFORCEMENT_RULE') NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `settings` LONGTEXT NOT NULL,
    `changeRequestId` VARCHAR(191) NULL,
    `enforcedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `enforcedById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `device_control_policy_companyId_idx`(`companyId`),
    UNIQUE INDEX `device_control_policy_companyId_category_key`(`companyId`, `category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `device_control_change_request` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `category` ENUM('ENCRYPTION', 'APP_PERMISSION', 'NETWORK_POLICY', 'ENFORCEMENT_RULE') NOT NULL,
    `settings` LONGTEXT NOT NULL,
    `reason` TEXT NULL,
    `status` ENUM('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'APPLIED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `makerId` VARCHAR(191) NULL,
    `makerName` VARCHAR(191) NULL,
    `submittedAt` DATETIME(3) NULL,
    `checkerId` VARCHAR(191) NULL,
    `checkerName` VARCHAR(191) NULL,
    `reviewedAt` DATETIME(3) NULL,
    `reviewNote` TEXT NULL,
    `resultingPolicyId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `device_control_change_request_companyId_status_idx`(`companyId`, `status`),
    INDEX `device_control_change_request_companyId_category_idx`(`companyId`, `category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vendor_ledger` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `vendorId` VARCHAR(191) NOT NULL,
    `vendorName` VARCHAR(200) NOT NULL,
    `entryType` VARCHAR(30) NOT NULL DEFAULT 'BILL',
    `reference` VARCHAR(100) NULL,
    `description` VARCHAR(500) NULL,
    `debit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `credit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `balance` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `currencyCode` VARCHAR(3) NOT NULL DEFAULT 'ETB',
    `currencyRate` DECIMAL(10, 4) NOT NULL DEFAULT 1.0,
    `linkedBillId` VARCHAR(191) NULL,
    `linkedPaymentId` VARCHAR(191) NULL,
    `linkedJournalEntryId` VARCHAR(36) NULL,
    `entryDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `vendor_ledger_companyId_idx`(`companyId`),
    INDEX `vendor_ledger_vendorId_idx`(`vendorId`),
    INDEX `vendor_ledger_entryDate_idx`(`entryDate`),
    INDEX `vendor_ledger_companyId_vendorId_idx`(`companyId`, `vendorId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `letter_of_credit` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `lcNumber` VARCHAR(100) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `vendorId` VARCHAR(191) NULL,
    `vendorName` VARCHAR(200) NULL,
    `purchaseOrderId` VARCHAR(191) NULL,
    `purchaseOrderNumber` VARCHAR(100) NULL,
    `issuingBank` VARCHAR(200) NOT NULL,
    `issuingBankBranch` VARCHAR(200) NULL,
    `issuingBankCountry` VARCHAR(3) NULL,
    `advisingBank` VARCHAR(200) NULL,
    `advisingBankBranch` VARCHAR(200) NULL,
    `advisingBankCountry` VARCHAR(3) NULL,
    `amount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `currencyCode` VARCHAR(3) NOT NULL DEFAULT 'USD',
    `issueDate` DATETIME(3) NULL,
    `expiryDate` DATETIME(3) NULL,
    `latestShipmentDate` DATETIME(3) NULL,
    `partialShipments` VARCHAR(50) NULL,
    `transshipmentAllowed` BOOLEAN NOT NULL DEFAULT false,
    `portOfLoading` VARCHAR(100) NULL,
    `portOfDischarge` VARCHAR(100) NULL,
    `incoterm` VARCHAR(20) NULL,
    `goodsDescription` VARCHAR(500) NULL,
    `hsCode` VARCHAR(20) NULL,
    `amendmentCount` INTEGER NOT NULL DEFAULT 0,
    `amendmentHistory` LONGTEXT NULL,
    `customsDeclarationIds` LONGTEXT NULL,
    `shipmentIds` LONGTEXT NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `letter_of_credit_lcNumber_key`(`lcNumber`),
    INDEX `letter_of_credit_companyId_idx`(`companyId`),
    INDEX `letter_of_credit_vendorId_idx`(`vendorId`),
    INDEX `letter_of_credit_status_idx`(`status`),
    INDEX `letter_of_credit_expiryDate_idx`(`expiryDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `landed_cost_allocation` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `purchaseOrderId` VARCHAR(191) NULL,
    `purchaseOrderNumber` VARCHAR(100) NULL,
    `billId` VARCHAR(191) NULL,
    `customsDeclarationId` VARCHAR(191) NULL,
    `totalLandedCost` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `cifValue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `freightCost` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `insuranceCost` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `customsDuty` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `exciseDuty` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `importSurtax` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `vatOnImport` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `advanceBit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `otherCosts` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `allocationMethod` VARCHAR(20) NOT NULL DEFAULT 'QUANTITY',
    `allocatedAcross` INTEGER NOT NULL DEFAULT 0,
    `costPerUnit` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `exchangeRate` DECIMAL(10, 4) NOT NULL DEFAULT 1.0,
    `currencyCode` VARCHAR(3) NOT NULL DEFAULT 'USD',
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `landed_cost_allocation_companyId_idx`(`companyId`),
    INDEX `landed_cost_allocation_purchaseOrderId_idx`(`purchaseOrderId`),
    INDEX `landed_cost_allocation_billId_idx`(`billId`),
    INDEX `landed_cost_allocation_customsDeclarationId_idx`(`customsDeclarationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `import_shipment` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `shipmentReference` VARCHAR(100) NOT NULL,
    `shipmentType` VARCHAR(30) NOT NULL DEFAULT 'FREIGHT_FORWARDER',
    `lcId` VARCHAR(191) NULL,
    `poId` VARCHAR(191) NULL,
    `customsDeclarationId` VARCHAR(191) NULL,
    `billId` VARCHAR(191) NULL,
    `freightForwarder` VARCHAR(200) NULL,
    `shippingLine` VARCHAR(200) NULL,
    `portOfLoading` VARCHAR(100) NULL,
    `portOfDischarge` VARCHAR(100) NULL,
    `finalDestination` VARCHAR(100) NULL,
    `vesselFlight` VARCHAR(100) NULL,
    `etd` DATETIME(3) NULL,
    `eta` DATETIME(3) NULL,
    `actualArrival` DATETIME(3) NULL,
    `clearedAt` DATETIME(3) NULL,
    `grossWeight` DECIMAL(18, 2) NULL,
    `netWeight` DECIMAL(18, 2) NULL,
    `volume` DECIMAL(18, 2) NULL,
    `containerNumber` VARCHAR(100) NULL,
    `containerType` VARCHAR(50) NULL,
    `sealNumber` VARCHAR(100) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'BOOKED',
    `trackingEvents` LONGTEXT NULL,
    `notes` TEXT NULL,
    `createdBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `import_shipment_companyId_idx`(`companyId`),
    INDEX `import_shipment_status_idx`(`status`),
    INDEX `import_shipment_eta_idx`(`eta`),
    INDEX `import_shipment_lcId_idx`(`lcId`),
    INDEX `import_shipment_poId_idx`(`poId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bom_header` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `itemCode` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 0,
    `unit` VARCHAR(10) NULL DEFAULT 'EA',
    `CostRollupDate` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `bom_header_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bom_line` (
    `id` VARCHAR(191) NOT NULL,
    `BomHeaderId` VARCHAR(191) NOT NULL,
    `LineOrder` INTEGER NOT NULL DEFAULT 0,
    `ComponentCode` VARCHAR(100) NULL,
    `description` TEXT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 0,
    `unit` VARCHAR(10) NULL DEFAULT 'EA',
    `IsPhantom` BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `module_manifest` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `displayName` VARCHAR(200) NOT NULL,
    `version` VARCHAR(50) NOT NULL,
    `description` TEXT NULL,
    `author` VARCHAR(200) NULL,
    `category` VARCHAR(100) NULL,
    `icon` VARCHAR(100) NULL,
    `isCore` BOOLEAN NOT NULL DEFAULT false,
    `dependsOn` TEXT NULL,
    `migrations` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `module_manifest_name_key`(`name`),
    INDEX `module_manifest_name_idx`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `module_setting` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `moduleName` VARCHAR(100) NOT NULL,
    `key` VARCHAR(200) NOT NULL,
    `value` LONGTEXT NULL,
    `type` VARCHAR(50) NOT NULL DEFAULT 'text',
    `group` VARCHAR(100) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `module_setting_companyId_idx`(`companyId`),
    INDEX `module_setting_moduleName_idx`(`moduleName`),
    UNIQUE INDEX `module_setting_companyId_moduleName_key_key`(`companyId`, `moduleName`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `verified_ledger_state` (
    `id` VARCHAR(191) NOT NULL,
    `sourceType` VARCHAR(50) NOT NULL,
    `sourceId` VARCHAR(36) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `reference` VARCHAR(200) NULL,
    `description` TEXT NULL,
    `amount` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `currencyCode` VARCHAR(3) NOT NULL DEFAULT 'ETB',
    `status` VARCHAR(50) NOT NULL DEFAULT 'VERIFIED',
    `verifiedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `verifiedBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `verified_ledger_state_sourceType_sourceId_idx`(`sourceType`, `sourceId`),
    INDEX `verified_ledger_state_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `webhook_endpoint` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `url` VARCHAR(500) NOT NULL,
    `secret` VARCHAR(200) NULL,
    `events` LONGTEXT NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `webhook_endpoint_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `webhook_delivery` (
    `id` VARCHAR(191) NOT NULL,
    `webhookId` VARCHAR(191) NOT NULL,
    `eventType` VARCHAR(100) NOT NULL,
    `payload` LONGTEXT NOT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    `responseStatus` INTEGER NULL,
    `errorMessage` TEXT NULL,
    `deliveredAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `webhook_delivery_webhookId_idx`(`webhookId`),
    INDEX `webhook_delivery_eventType_idx`(`eventType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `financial_tracking` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `totalRevenue` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `totalExpenses` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `lastTransactionAt` DATETIME(3) NULL,
    `lastTransactionRef` VARCHAR(200) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `financial_tracking_companyId_key`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `geographic_tax_rule` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `region` VARCHAR(200) NOT NULL,
    `taxType` VARCHAR(100) NOT NULL,
    `rate` DECIMAL(65, 30) NOT NULL,
    `threshold` DECIMAL(65, 30) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `effectiveFrom` DATETIME(3) NULL,
    `effectiveTo` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `geographic_tax_rule_companyId_idx`(`companyId`),
    INDEX `geographic_tax_rule_region_idx`(`region`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ocr_extraction` (
    `id` VARCHAR(191) NOT NULL,
    `receiptUrl` VARCHAR(500) NOT NULL,
    `sourceType` VARCHAR(50) NOT NULL,
    `sourceId` VARCHAR(36) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `extractedText` LONGTEXT NULL,
    `vendorName` VARCHAR(200) NULL,
    `amount` DECIMAL(65, 30) NULL,
    `taxAmount` DECIMAL(65, 30) NULL,
    `date` VARCHAR(50) NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    `extractedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ocr_extraction_sourceType_sourceId_idx`(`sourceType`, `sourceId`),
    INDEX `ocr_extraction_receiptUrl_idx`(`receiptUrl`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `receipt_storage` (
    `id` VARCHAR(191) NOT NULL,
    `receiptUrl` VARCHAR(500) NOT NULL,
    `sourceType` VARCHAR(50) NOT NULL,
    `sourceId` VARCHAR(36) NOT NULL,
    `companyId` VARCHAR(191) NULL,
    `compressed` BOOLEAN NOT NULL DEFAULT false,
    `compressedAt` DATETIME(3) NULL,
    `fileState` VARCHAR(50) NOT NULL DEFAULT 'STORED',
    `sizeBytes` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `receipt_storage_receiptUrl_key`(`receiptUrl`),
    INDEX `receipt_storage_sourceType_sourceId_idx`(`sourceType`, `sourceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `multi_currency_exception` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `bankAccountId` VARCHAR(191) NOT NULL,
    `transactionId` VARCHAR(191) NOT NULL,
    `transactionCurrency` VARCHAR(3) NOT NULL,
    `accountCurrency` VARCHAR(3) NOT NULL,
    `transactionAmount` DECIMAL(65, 30) NOT NULL,
    `thresholdImbalance` BOOLEAN NOT NULL DEFAULT false,
    `status` VARCHAR(50) NOT NULL DEFAULT 'FLAGGED',
    `resolvedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `multi_currency_exception_companyId_idx`(`companyId`),
    INDEX `multi_currency_exception_transactionId_idx`(`transactionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `dual_node_verification` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `journalEntryId` VARCHAR(191) NOT NULL,
    `reference` VARCHAR(200) NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'VERIFIED',
    `expectedBalance` DECIMAL(65, 30) NOT NULL,
    `actualBalance` DECIMAL(65, 30) NOT NULL,
    `deviation` DECIMAL(65, 30) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `dual_node_verification_companyId_idx`(`companyId`),
    INDEX `dual_node_verification_journalEntryId_idx`(`journalEntryId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `asset_liability_loop` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `journalEntryId` VARCHAR(191) NOT NULL,
    `assetTotal` DECIMAL(65, 30) NOT NULL,
    `liabilityTotal` DECIMAL(65, 30) NOT NULL,
    `imbalance` DECIMAL(65, 30) NOT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'MATCHED',
    `resolvedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `asset_liability_loop_companyId_idx`(`companyId`),
    INDEX `asset_liability_loop_journalEntryId_idx`(`journalEntryId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `profile_metadata_scope` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `scopeKey` VARCHAR(200) NOT NULL,
    `scopeName` VARCHAR(200) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `profile_metadata_scope_companyId_idx`(`companyId`),
    UNIQUE INDEX `profile_metadata_scope_companyId_scopeKey_key`(`companyId`, `scopeKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `profile_metadata` (
    `id` VARCHAR(191) NOT NULL,
    `contactId` VARCHAR(36) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `scopeId` VARCHAR(191) NOT NULL,
    `scopeKey` VARCHAR(200) NOT NULL,
    `localizedAttributes` LONGTEXT NOT NULL,
    `syncedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `profile_metadata_contactId_scopeKey_idx`(`contactId`, `scopeKey`),
    INDEX `profile_metadata_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payroll_deduction_calculation` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `year` INTEGER NOT NULL,
    `month` INTEGER NOT NULL,
    `totalGross` DECIMAL(65, 30) NOT NULL,
    `totalNet` DECIMAL(65, 30) NOT NULL,
    `employeeCount` INTEGER NOT NULL,
    `pitCalculated` BOOLEAN NOT NULL DEFAULT false,
    `pensionCalculated` BOOLEAN NOT NULL DEFAULT false,
    `drrfCalculated` BOOLEAN NOT NULL DEFAULT false,
    `loanDeductionsCalculated` BOOLEAN NOT NULL DEFAULT false,
    `otherDeductionsCalculated` BOOLEAN NOT NULL DEFAULT false,
    `calculatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `calculatedBy` VARCHAR(100) NOT NULL,

    INDEX `payroll_deduction_calculation_companyId_idx`(`companyId`),
    UNIQUE INDEX `payroll_deduction_calculation_companyId_year_month_key`(`companyId`, `year`, `month`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `batch_payout` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(36) NOT NULL,
    `employeeName` VARCHAR(200) NOT NULL,
    `bankName` VARCHAR(200) NULL,
    `accountNumber` VARCHAR(100) NULL,
    `amount` DECIMAL(65, 30) NOT NULL,
    `year` INTEGER NOT NULL,
    `month` INTEGER NOT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'QUEUED',
    `reference` VARCHAR(200) NULL,
    `processedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `batch_payout_companyId_idx`(`companyId`),
    UNIQUE INDEX `batch_payout_employeeId_year_month_key`(`employeeId`, `year`, `month`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `period_close` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `period` VARCHAR(7) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
    `lockedBy` VARCHAR(191) NULL,
    `lockedAt` DATETIME(3) NULL,
    `auditFirmId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `period_close_companyId_status_idx`(`companyId`, `status`),
    UNIQUE INDEX `period_close_companyId_period_key`(`companyId`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wht_withholding` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `vendorId` VARCHAR(191) NULL,
    `invoiceId` VARCHAR(191) NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `rate` DECIMAL(5, 2) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `period` VARCHAR(7) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `wht_withholding_companyId_period_idx`(`companyId`, `period`),
    INDEX `wht_withholding_companyId_type_idx`(`companyId`, `type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payroll_line` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `payrollRecordId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `head` VARCHAR(100) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `isDeduction` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `payroll_line_companyId_payrollRecordId_idx`(`companyId`, `payrollRecordId`),
    INDEX `payroll_line_employeeId_idx`(`employeeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `feature_entitlement` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `featureKey` VARCHAR(100) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `expiresAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `feature_entitlement_companyId_idx`(`companyId`),
    UNIQUE INDEX `feature_entitlement_companyId_featureKey_key`(`companyId`, `featureKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ecl_provision` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `invoiceId` VARCHAR(191) NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `period` VARCHAR(7) NOT NULL,
    `method` VARCHAR(191) NOT NULL,
    `stage` VARCHAR(191) NOT NULL DEFAULT 'STAGE_1',
    `currencyCode` VARCHAR(3) NOT NULL DEFAULT 'ETB',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ecl_provision_companyId_period_idx`(`companyId`, `period`),
    INDEX `ecl_provision_companyId_stage_idx`(`companyId`, `stage`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ifrs15_schedule` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `contractId` VARCHAR(191) NOT NULL,
    `performanceObligation` VARCHAR(191) NOT NULL,
    `totalTransactionPrice` DECIMAL(18, 2) NOT NULL,
    `recognizedAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `remainingAmount` DECIMAL(18, 2) NOT NULL,
    `currencyCode` VARCHAR(3) NOT NULL DEFAULT 'ETB',
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NOT NULL,
    `recognitionMethod` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ifrs15_schedule_companyId_contractId_idx`(`companyId`, `contractId`),
    INDEX `ifrs15_schedule_companyId_startDate_idx`(`companyId`, `startDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fixed_asset_disposal` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `assetId` VARCHAR(191) NOT NULL,
    `disposalType` VARCHAR(191) NOT NULL,
    `disposalDate` DATETIME(3) NOT NULL,
    `proceeds` DECIMAL(18, 2) NOT NULL,
    `netBookValue` DECIMAL(18, 2) NOT NULL,
    `gainLoss` DECIMAL(18, 2) NOT NULL,
    `buyerId` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `fixed_asset_disposal_companyId_disposalDate_idx`(`companyId`, `disposalDate`),
    INDEX `fixed_asset_disposal_assetId_idx`(`assetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fx_rate` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `currency` VARCHAR(3) NOT NULL,
    `rate` DECIMAL(18, 6) NOT NULL,
    `rateType` VARCHAR(191) NOT NULL,
    `asOf` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `fx_rate_companyId_currency_idx`(`companyId`, `currency`),
    UNIQUE INDEX `fx_rate_companyId_currency_rateType_asOf_key`(`companyId`, `currency`, `rateType`, `asOf`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `entity_group` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `parentId` VARCHAR(191) NULL,
    `reportCurrency` VARCHAR(3) NOT NULL DEFAULT 'ETB',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `elimination_entry` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `entityGroupId` VARCHAR(191) NULL,
    `accountCode` VARCHAR(20) NOT NULL,
    `debit` DECIMAL(18, 2) NOT NULL,
    `credit` DECIMAL(18, 2) NOT NULL,
    `description` TEXT NULL,
    `period` VARCHAR(7) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `elimination_entry_companyId_period_idx`(`companyId`, `period`),
    INDEX `elimination_entry_entityGroupId_idx`(`entityGroupId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `translation_reserve` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `entityId` VARCHAR(191) NOT NULL,
    `currency` VARCHAR(3) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `period` VARCHAR(7) NOT NULL,
    `translationType` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `translation_reserve_companyId_period_idx`(`companyId`, `period`),
    INDEX `translation_reserve_entityId_idx`(`entityId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `report_definition` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `period` VARCHAR(7) NOT NULL,
    `definition` LONGTEXT NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `report_definition_companyId_idx`(`companyId`),
    UNIQUE INDEX `report_definition_companyId_type_period_key`(`companyId`, `type`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `report_line` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `reportDefinitionId` VARCHAR(191) NOT NULL,
    `lineOrder` INTEGER NOT NULL,
    `accountCode` VARCHAR(20) NOT NULL,
    `description` VARCHAR(200) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `isHeader` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `report_line_companyId_reportDefinitionId_idx`(`companyId`, `reportDefinitionId`),
    INDEX `report_line_reportDefinitionId_idx`(`reportDefinitionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `app_installation` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `appId` VARCHAR(191) NOT NULL,
    `version` VARCHAR(20) NOT NULL DEFAULT '1.0.0',
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `config` LONGTEXT NULL,
    `installedBy` VARCHAR(100) NULL,
    `installedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `app_installation_companyId_idx`(`companyId`),
    INDEX `app_installation_appId_idx`(`appId`),
    INDEX `app_installation_status_idx`(`status`),
    UNIQUE INDEX `app_installation_companyId_appId_key`(`companyId`, `appId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `module_download_job` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `moduleAlias` VARCHAR(100) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `deploymentType` VARCHAR(20) NOT NULL DEFAULT 'SAAS',
    `downloadUrl` VARCHAR(1000) NULL,
    `targetPath` VARCHAR(500) NULL,
    `progress` INTEGER NOT NULL DEFAULT 0,
    `message` TEXT NULL,
    `sha256` VARCHAR(64) NULL,
    `triggeredBy` VARCHAR(100) NULL,
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `module_download_job_companyId_idx`(`companyId`),
    INDEX `module_download_job_companyId_moduleAlias_idx`(`companyId`, `moduleAlias`),
    INDEX `module_download_job_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `eims_bsp_result` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `testCaseId` VARCHAR(50) NOT NULL,
    `documentNumber` VARCHAR(50) NULL,
    `irn` VARCHAR(64) NULL,
    `result` VARCHAR(10) NOT NULL,
    `notes` TEXT NULL,
    `recordedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `eims_bsp_result_companyId_idx`(`companyId`),
    INDEX `eims_bsp_result_testCaseId_idx`(`testCaseId`),
    INDEX `eims_bsp_result_result_idx`(`result`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `security_assessment` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
    `currentPhase` VARCHAR(30) NULL,
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `conductedBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `security_assessment_companyId_idx`(`companyId`),
    INDEX `security_assessment_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `security_scan` (
    `id` VARCHAR(191) NOT NULL,
    `assessmentId` VARCHAR(191) NOT NULL,
    `phase` VARCHAR(30) NOT NULL,
    `scanType` VARCHAR(50) NOT NULL,
    `target` VARCHAR(500) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `result` TEXT NULL,
    `evidence` TEXT NULL,
    `severity` VARCHAR(20) NULL,
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `security_scan_assessmentId_idx`(`assessmentId`),
    INDEX `security_scan_phase_idx`(`phase`),
    INDEX `security_scan_scanType_idx`(`scanType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `security_finding` (
    `id` VARCHAR(191) NOT NULL,
    `assessmentId` VARCHAR(191) NOT NULL,
    `scanId` VARCHAR(191) NULL,
    `severity` VARCHAR(20) NOT NULL,
    `category` VARCHAR(50) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NOT NULL,
    `affectedResource` VARCHAR(500) NULL,
    `remediation` TEXT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    `assignedTo` VARCHAR(100) NULL,
    `resolvedAt` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `security_finding_assessmentId_idx`(`assessmentId`),
    INDEX `security_finding_scanId_idx`(`scanId`),
    INDEX `security_finding_severity_idx`(`severity`),
    INDEX `security_finding_status_idx`(`status`),
    INDEX `security_finding_category_idx`(`category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `token_blacklist` (
    `id` VARCHAR(191) NOT NULL,
    `jti` VARCHAR(100) NOT NULL,
    `userId` VARCHAR(36) NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `token_blacklist_jti_key`(`jti`),
    INDEX `token_blacklist_jti_idx`(`jti`),
    INDEX `token_blacklist_userId_idx`(`userId`),
    INDEX `token_blacklist_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `session` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `refreshToken` VARCHAR(255) NOT NULL,
    `ipAddress` VARCHAR(45) NULL,
    `userAgent` VARCHAR(255) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastUsedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `revokedAt` DATETIME(3) NULL,

    UNIQUE INDEX `session_refreshToken_key`(`refreshToken`),
    INDEX `session_userId_idx`(`userId`),
    INDEX `session_isActive_idx`(`isActive`),
    INDEX `session_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cyber_audit` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
    `conductedBy` VARCHAR(100) NULL,
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `cyber_audit_companyId_idx`(`companyId`),
    INDEX `cyber_audit_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cyber_audit_metric` (
    `id` VARCHAR(191) NOT NULL,
    `auditId` VARCHAR(191) NOT NULL,
    `areaNumber` VARCHAR(10) NOT NULL,
    `areaName` VARCHAR(100) NOT NULL,
    `metricNumber` VARCHAR(10) NOT NULL,
    `metricName` VARCHAR(200) NOT NULL,
    `requirement` TEXT NOT NULL,
    `explanation` TEXT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `evidence` TEXT NULL,
    `remarks` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `cyber_audit_metric_auditId_idx`(`auditId`),
    INDEX `cyber_audit_metric_areaNumber_idx`(`areaNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cyber_audit_finding` (
    `id` VARCHAR(191) NOT NULL,
    `auditId` VARCHAR(191) NOT NULL,
    `metricId` VARCHAR(191) NULL,
    `severity` VARCHAR(20) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NOT NULL,
    `remediation` TEXT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    `assignedTo` VARCHAR(100) NULL,
    `resolvedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `cyber_audit_finding_auditId_idx`(`auditId`),
    INDEX `cyber_audit_finding_severity_idx`(`severity`),
    INDEX `cyber_audit_finding_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vandv_submission` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `period` VARCHAR(7) NOT NULL,
    `confirmationNumber` VARCHAR(50) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'SUBMITTED',
    `payload` LONGTEXT NULL,
    `submittedBy` VARCHAR(100) NULL,
    `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `vandv_submission_confirmationNumber_key`(`confirmationNumber`),
    INDEX `vandv_submission_companyId_period_idx`(`companyId`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vandv_draft` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `period` VARCHAR(7) NOT NULL,
    `values` LONGTEXT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `vandv_draft_companyId_period_idx`(`companyId`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `license_activation` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `licenseKey` VARCHAR(500) NOT NULL,
    `signature` LONGTEXT NOT NULL,
    `expiresAt` DATETIME(3) NULL,
    `isValid` BOOLEAN NOT NULL DEFAULT true,
    `registeredModules` LONGTEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `license_activation_companyId_idx`(`companyId`),
    INDEX `license_activation_expiresAt_idx`(`expiresAt`),
    UNIQUE INDEX `license_activation_companyId_licenseKey_key`(`companyId`, `licenseKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_ledger_chain` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(36) NOT NULL,
    `entityType` VARCHAR(50) NOT NULL,
    `entityId` VARCHAR(36) NOT NULL,
    `dataHash` VARCHAR(64) NOT NULL,
    `previousHash` VARCHAR(64) NULL,
    `chainHash` VARCHAR(64) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_ledger_chain_companyId_idx`(`companyId`),
    INDEX `audit_ledger_chain_entityType_entityId_idx`(`entityType`, `entityId`),
    INDEX `audit_ledger_chain_companyId_createdAt_idx`(`companyId`, `createdAt` DESC),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `universal_transaction` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(36) NOT NULL,
    `irnRef` VARCHAR(64) NULL,
    `invoiceId` VARCHAR(36) NULL,
    `invoiceAmount` DECIMAL(18, 2) NULL,
    `settlementRef` VARCHAR(200) NULL,
    `settlementAmount` DECIMAL(18, 2) NULL,
    `settledAt` DATETIME(3) NULL,
    `vatPeriod` VARCHAR(7) NULL,
    `vatFilingId` VARCHAR(36) NULL,
    `vatAmount` DECIMAL(18, 2) NULL,
    `matchStatus` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `discrepancyNotes` LONGTEXT NULL,
    `resolvedBy` VARCHAR(100) NULL,
    `resolvedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `universal_transaction_companyId_idx`(`companyId`),
    INDEX `universal_transaction_companyId_matchStatus_idx`(`companyId`, `matchStatus`),
    INDEX `universal_transaction_irnRef_idx`(`irnRef`),
    INDEX `universal_transaction_settlementRef_idx`(`settlementRef`),
    INDEX `universal_transaction_vatPeriod_idx`(`vatPeriod`),
    INDEX `universal_transaction_invoiceId_idx`(`invoiceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_certificate` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(36) NOT NULL,
    `filingId` VARCHAR(36) NOT NULL,
    `periodKey` VARCHAR(20) NOT NULL,
    `auditorTin` VARCHAR(20) NOT NULL,
    `declarationDigest` VARCHAR(64) NOT NULL,
    `auditorSignature` LONGTEXT NOT NULL,
    `signatureAlgorithm` VARCHAR(30) NOT NULL DEFAULT 'RSA-SHA512',
    `signatureVerified` BOOLEAN NOT NULL DEFAULT false,
    `verifiedAt` DATETIME(3) NULL,
    `certificateHash` VARCHAR(64) NULL,
    `signedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `engagementId` VARCHAR(36) NULL,

    INDEX `audit_certificate_companyId_idx`(`companyId`),
    INDEX `audit_certificate_filingId_idx`(`filingId`),
    INDEX `audit_certificate_auditorTin_idx`(`auditorTin`),
    INDEX `audit_certificate_periodKey_idx`(`periodKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `interim_payment_certificate` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(36) NOT NULL,
    `projectId` VARCHAR(36) NOT NULL,
    `contractId` VARCHAR(36) NOT NULL,
    `certificateNo` VARCHAR(50) NOT NULL,
    `milestoneId` VARCHAR(36) NULL,
    `cumulativeValue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `grossAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `retentionPct` DECIMAL(5, 4) NOT NULL DEFAULT 0.05,
    `retentionAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `whtAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `netPayable` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    `certifiedByTin` VARCHAR(20) NULL,
    `certifiedAt` DATETIME(3) NULL,
    `certSignature` LONGTEXT NULL,
    `documentHash` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `interim_payment_certificate_companyId_projectId_idx`(`companyId`, `projectId`),
    INDEX `interim_payment_certificate_companyId_status_idx`(`companyId`, `status`),
    UNIQUE INDEX `interim_payment_certificate_companyId_certificateNo_key`(`companyId`, `certificateNo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `retention_receivable` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(36) NOT NULL,
    `projectId` VARCHAR(36) NOT NULL,
    `retentionHeld` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `retentionReleased` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `balance` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `terms` TEXT NULL,
    `dlpExpiryAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `retention_receivable_companyId_projectId_idx`(`companyId`, `projectId`),
    INDEX `retention_receivable_companyId_dlpExpiryAt_idx`(`companyId`, `dlpExpiryAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `waybill` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(36) NOT NULL,
    `waybillNo` VARCHAR(50) NOT NULL,
    `transporterTin` VARCHAR(20) NOT NULL,
    `origin` VARCHAR(300) NOT NULL,
    `destination` VARCHAR(300) NOT NULL,
    `goodsDescription` VARCHAR(500) NOT NULL,
    `weightKg` DECIMAL(12, 3) NULL,
    `packageCount` INTEGER NULL,
    `declaredValue` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `linkedIrn` VARCHAR(64) NULL,
    `vatInputLedgerId` VARCHAR(36) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `documentHash` VARCHAR(64) NULL,
    `issuedAt` DATETIME(3) NULL,
    `deliveredAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `waybill_companyId_status_idx`(`companyId`, `status`),
    INDEX `waybill_transporterTin_idx`(`transporterTin`),
    INDEX `waybill_linkedIrn_idx`(`linkedIrn`),
    UNIQUE INDEX `waybill_companyId_waybillNo_key`(`companyId`, `waybillNo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `statutory_audit_engagement` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(36) NOT NULL,
    `auditorTin` VARCHAR(20) NOT NULL,
    `auditorName` VARCHAR(200) NOT NULL,
    `firmName` VARCHAR(200) NULL,
    `engagementPeriod` VARCHAR(30) NOT NULL,
    `engagementType` VARCHAR(20) NOT NULL DEFAULT 'EXTERNAL',
    `auditorPublicKey` LONGTEXT NULL,
    `keyAlgorithm` VARCHAR(30) NOT NULL DEFAULT 'RSA-SHA512',
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `authorizedByUserId` VARCHAR(36) NULL,
    `authorizedAt` DATETIME(3) NULL,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `statutory_audit_engagement_companyId_idx`(`companyId`),
    INDEX `statutory_audit_engagement_auditorTin_idx`(`auditorTin`),
    INDEX `statutory_audit_engagement_companyId_status_idx`(`companyId`, `status`),
    INDEX `statutory_audit_engagement_endDate_idx`(`endDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bank_branch` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `branchCode` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `nbeCode` VARCHAR(191) NULL,
    `vaultAccountId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `bank_branch_tenantId_companyId_idx`(`tenantId`, `companyId`),
    UNIQUE INDEX `bank_branch_companyId_branchCode_key`(`companyId`, `branchCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `teller_drawer` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `branchId` VARCHAR(191) NOT NULL,
    `tellerUserId` VARCHAR(191) NOT NULL,
    `cashAccountId` VARCHAR(191) NOT NULL,
    `openBalance` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `currentBalance` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `teller_drawer_tenantId_branchId_idx`(`tenantId`, `branchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `deposit_account` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `branchId` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `accountNo` VARCHAR(191) NOT NULL,
    `productType` VARCHAR(191) NOT NULL,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'ETB',
    `ledgerBalance` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `availableBalance` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `accruedInterest` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `deposit_account_accountNo_key`(`accountNo`),
    INDEX `deposit_account_tenantId_companyId_customerId_idx`(`tenantId`, `companyId`, `customerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loan_facility` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `loanNumber` VARCHAR(191) NOT NULL,
    `principalAmount` DECIMAL(18, 2) NOT NULL,
    `interestRate` DECIMAL(8, 4) NOT NULL,
    `eirRate` DECIMAL(8, 4) NOT NULL,
    `ifrs9Stage` INTEGER NOT NULL DEFAULT 1,
    `eclAllowance` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `outstandingPrincipal` DECIMAL(18, 2) NOT NULL,
    `maturityDate` DATETIME(3) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `loan_facility_loanNumber_key`(`loanNumber`),
    INDEX `loan_facility_tenantId_companyId_customerId_idx`(`tenantId`, `companyId`, `customerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `clearing_instruction` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `channel` VARCHAR(191) NOT NULL,
    `direction` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `reference` VARCHAR(191) NOT NULL,
    `settlementStatus` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `clearing_instruction_reference_key`(`reference`),
    INDEX `clearing_instruction_tenantId_companyId_idx`(`tenantId`, `companyId`),
    INDEX `clearing_instruction_reference_idx`(`reference`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gov_fund` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `fundCode` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `fiscalYear` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `gov_fund_tenantId_companyId_idx`(`tenantId`, `companyId`),
    UNIQUE INDEX `gov_fund_companyId_fundCode_fiscalYear_key`(`companyId`, `fundCode`, `fiscalYear`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `budget_vote` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `fundId` VARCHAR(191) NOT NULL,
    `programCode` VARCHAR(191) NOT NULL,
    `subProgramCode` VARCHAR(191) NOT NULL,
    `activityCode` VARCHAR(191) NOT NULL,
    `accountCode` VARCHAR(191) NOT NULL,
    `approvedAmount` DECIMAL(18, 2) NOT NULL,
    `revisedAmount` DECIMAL(18, 2) NOT NULL,
    `committedAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `expendedAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `budget_vote_tenantId_companyId_fundId_idx`(`tenantId`, `companyId`, `fundId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `encumbrance` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `budgetVoteId` VARCHAR(191) NOT NULL,
    `poOrContractRef` VARCHAR(191) NOT NULL,
    `vendorId` VARCHAR(191) NOT NULL,
    `encumberedAmount` DECIMAL(18, 2) NOT NULL,
    `liquidatedAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `encumbrance_tenantId_companyId_budgetVoteId_idx`(`tenantId`, `companyId`, `budgetVoteId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gov_payment_voucher` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `voucherNo` VARCHAR(191) NOT NULL,
    `budgetVoteId` VARCHAR(191) NOT NULL,
    `encumbranceId` VARCHAR(191) NULL,
    `payeeName` VARCHAR(191) NOT NULL,
    `payeeTin` VARCHAR(191) NULL,
    `grossAmount` DECIMAL(18, 2) NOT NULL,
    `whtAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `netPayable` DECIMAL(18, 2) NOT NULL,
    `approvalStage` VARCHAR(191) NOT NULL DEFAULT 'PREPARED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `gov_payment_voucher_voucherNo_key`(`voucherNo`),
    INDEX `gov_payment_voucher_tenantId_companyId_idx`(`tenantId`, `companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `revenue_receipt` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `receiptNo` VARCHAR(191) NOT NULL,
    `fundId` VARCHAR(191) NOT NULL,
    `revenueCode` VARCHAR(191) NOT NULL,
    `payerName` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `collectedOffline` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `revenue_receipt_receiptNo_key`(`receiptNo`),
    INDEX `revenue_receipt_tenantId_companyId_fundId_idx`(`tenantId`, `companyId`, `fundId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bill_of_materials` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `finishedItemId` VARCHAR(191) NOT NULL,
    `version` VARCHAR(191) NOT NULL,
    `yieldQty` DECIMAL(18, 4) NOT NULL DEFAULT 1,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `lines` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `bill_of_materials_tenantId_companyId_finishedItemId_idx`(`tenantId`, `companyId`, `finishedItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `work_center` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `hourlyMachineRate` DECIMAL(18, 2) NOT NULL,
    `hourlyLaborRate` DECIMAL(18, 2) NOT NULL,
    `overheadAccountId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `work_center_tenantId_companyId_idx`(`tenantId`, `companyId`),
    UNIQUE INDEX `work_center_companyId_code_key`(`companyId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `work_order` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `woNumber` VARCHAR(191) NOT NULL,
    `bomId` VARCHAR(191) NOT NULL,
    `workCenterId` VARCHAR(191) NOT NULL,
    `plannedQty` DECIMAL(18, 4) NOT NULL,
    `completedQty` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `scrappedQty` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `wipAccountId` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PLANNED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `work_order_woNumber_key`(`woNumber`),
    INDEX `work_order_tenantId_companyId_idx`(`tenantId`, `companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `production_run` (
    `id` VARCHAR(191) NOT NULL,
    `workOrderId` VARCHAR(191) NOT NULL,
    `shiftDate` DATETIME(3) NOT NULL,
    `machineHours` DECIMAL(10, 2) NOT NULL,
    `laborHours` DECIMAL(10, 2) NOT NULL,
    `goodQty` DECIMAL(18, 4) NOT NULL,
    `scrapQty` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `batchLotNo` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `production_run_workOrderId_shiftDate_idx`(`workOrderId`, `shiftDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cost_rollup` (
    `id` VARCHAR(191) NOT NULL,
    `workOrderId` VARCHAR(191) NOT NULL,
    `rawMaterialCost` DECIMAL(18, 2) NOT NULL,
    `directLaborCost` DECIMAL(18, 2) NOT NULL,
    `factoryOverheadCost` DECIMAL(18, 2) NOT NULL,
    `unitStandardCost` DECIMAL(18, 4) NOT NULL,
    `unitActualCost` DECIMAL(18, 4) NOT NULL,
    `varianceAmount` DECIMAL(18, 2) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `cost_rollup_workOrderId_key`(`workOrderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `donor` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `donorType` VARCHAR(191) NOT NULL,
    `reportingCurrency` VARCHAR(191) NOT NULL DEFAULT 'USD',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `donor_tenantId_companyId_idx`(`tenantId`, `companyId`),
    UNIQUE INDEX `donor_companyId_code_key`(`companyId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `grant_agreement` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `donorId` VARCHAR(191) NOT NULL,
    `grantCode` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `restrictionType` VARCHAR(191) NOT NULL,
    `totalAward` DECIMAL(18, 2) NOT NULL,
    `awardCurrency` VARCHAR(191) NOT NULL DEFAULT 'USD',
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NOT NULL,
    `indirectCostRatePct` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `grant_agreement_grantCode_key`(`grantCode`),
    INDEX `grant_agreement_tenantId_companyId_donorId_idx`(`tenantId`, `companyId`, `donorId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `grant_budget_line` (
    `id` VARCHAR(191) NOT NULL,
    `grantId` VARCHAR(191) NOT NULL,
    `lineCode` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `accountCode` VARCHAR(191) NOT NULL,
    `budgetAmount` DECIMAL(18, 2) NOT NULL,
    `spentAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `grant_budget_line_grantId_idx`(`grantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `donor_disbursement` (
    `id` VARCHAR(191) NOT NULL,
    `grantId` VARCHAR(191) NOT NULL,
    `receiptDate` DATETIME(3) NOT NULL,
    `amountForeign` DECIMAL(18, 2) NOT NULL,
    `exchangeRate` DECIMAL(18, 6) NOT NULL,
    `amountBase` DECIMAL(18, 2) NOT NULL,
    `bankAccountId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `donor_disbursement_grantId_idx`(`grantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cost_allocation_rule` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `basis` VARCHAR(191) NOT NULL,
    `splits` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `cost_allocation_rule_tenantId_companyId_idx`(`tenantId`, `companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `construction_contract` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `contractNo` VARCHAR(191) NOT NULL,
    `clientId` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `contractSum` DECIMAL(18, 2) NOT NULL,
    `retentionPct` DECIMAL(5, 2) NOT NULL DEFAULT 10,
    `advancePaymentPct` DECIMAL(5, 2) NOT NULL DEFAULT 20,
    `advanceRecovered` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `estimatedTotalCost` DECIMAL(18, 2) NOT NULL,
    `pocMethod` VARCHAR(191) NOT NULL DEFAULT 'COST_TO_COST',
    `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `construction_contract_contractNo_key`(`contractNo`),
    INDEX `construction_contract_tenantId_companyId_clientId_idx`(`tenantId`, `companyId`, `clientId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `boq_item` (
    `id` VARCHAR(191) NOT NULL,
    `contractId` VARCHAR(191) NOT NULL,
    `itemCode` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NOT NULL,
    `unit` VARCHAR(191) NOT NULL,
    `contractQty` DECIMAL(18, 4) NOT NULL,
    `unitRate` DECIMAL(18, 2) NOT NULL,
    `totalPrice` DECIMAL(18, 2) NOT NULL,
    `executedQty` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `certifiedQty` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `boq_item_contractId_idx`(`contractId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `subcontract` (
    `id` VARCHAR(191) NOT NULL,
    `contractId` VARCHAR(191) NOT NULL,
    `subcontractorId` VARCHAR(191) NOT NULL,
    `scope` VARCHAR(191) NOT NULL,
    `contractValue` DECIMAL(18, 2) NOT NULL,
    `retentionPct` DECIMAL(5, 2) NOT NULL DEFAULT 10,
    `certifiedToDate` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `subcontract_contractId_idx`(`contractId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `site_timesheet_equipment` (
    `id` VARCHAR(191) NOT NULL,
    `contractId` VARCHAR(191) NOT NULL,
    `workDate` DATETIME(3) NOT NULL,
    `equipmentId` VARCHAR(191) NULL,
    `hoursUsed` DECIMAL(10, 2) NOT NULL,
    `ratePerHour` DECIMAL(18, 2) NOT NULL,
    `fuelCost` DECIMAL(18, 2) NOT NULL,
    `laborCost` DECIMAL(18, 2) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `site_timesheet_equipment_contractId_workDate_idx`(`contractId`, `workDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `price_list` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `currency` VARCHAR(191) NOT NULL,
    `tier` VARCHAR(191) NOT NULL,
    `validFrom` DATETIME(3) NOT NULL,
    `validTo` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `price_list_tenantId_companyId_idx`(`tenantId`, `companyId`),
    UNIQUE INDEX `price_list_companyId_code_key`(`companyId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pos_terminal` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `branchId` VARCHAR(191) NOT NULL,
    `mrcNumber` VARCHAR(191) NOT NULL,
    `cashAccountId` VARCHAR(191) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `pos_terminal_mrcNumber_key`(`mrcNumber`),
    INDEX `pos_terminal_tenantId_companyId_branchId_idx`(`tenantId`, `companyId`, `branchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pos_shift` (
    `id` VARCHAR(191) NOT NULL,
    `terminalId` VARCHAR(191) NOT NULL,
    `cashierUserId` VARCHAR(191) NOT NULL,
    `openedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `closedAt` DATETIME(3) NULL,
    `openingFloat` DECIMAL(18, 2) NOT NULL,
    `expectedCash` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `countedCash` DECIMAL(18, 2) NULL,
    `zReportNumber` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `pos_shift_terminalId_openedAt_idx`(`terminalId`, `openedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `commercial_invoice` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `invoiceNumber` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `shiftId` VARCHAR(191) NULL,
    `subTotal` DECIMAL(18, 2) NOT NULL,
    `vatAmount` DECIMAL(18, 2) NOT NULL,
    `whtAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `grandTotal` DECIMAL(18, 2) NOT NULL,
    `morIrn` VARCHAR(191) NULL,
    `morQrPayload` TEXT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'POSTED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `commercial_invoice_invoiceNumber_key`(`invoiceNumber`),
    INDEX `commercial_invoice_tenantId_companyId_customerId_idx`(`tenantId`, `companyId`, `customerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `consignment_batch` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `partnerId` VARCHAR(191) NOT NULL,
    `direction` VARCHAR(191) NOT NULL,
    `warehouseId` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `consignment_batch_tenantId_companyId_partnerId_idx`(`tenantId`, `companyId`, `partnerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `commercial_promotion` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `discountType` VARCHAR(191) NOT NULL,
    `rules` JSON NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `commercial_promotion_tenantId_companyId_idx`(`tenantId`, `companyId`),
    UNIQUE INDEX `commercial_promotion_companyId_code_key`(`companyId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `system_installation` (
    `id` VARCHAR(191) NOT NULL,
    `deploymentMode` ENUM('SAAS', 'ON_PREM') NOT NULL DEFAULT 'SAAS',
    `hardwareFingerprint` VARCHAR(191) NULL,
    `applianceVersion` VARCHAR(191) NOT NULL,
    `lastHeartbeatAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `license_certificate` (
    `id` VARCHAR(191) NOT NULL,
    `installationId` VARCHAR(191) NOT NULL,
    `tenantCode` VARCHAR(191) NOT NULL,
    `tin` VARCHAR(191) NOT NULL,
    `licensedSectors` VARCHAR(191) NOT NULL,
    `maxUsers` INTEGER NOT NULL,
    `maxBranches` INTEGER NOT NULL,
    `issuedAt` DATETIME(3) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `graceDays` INTEGER NOT NULL DEFAULT 14,
    `status` ENUM('ACTIVE', 'GRACE_PERIOD', 'EXPIRED', 'REVOKED') NOT NULL DEFAULT 'ACTIVE',
    `ed25519Signature` VARCHAR(191) NOT NULL,
    `rawLicenseToken` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `license_certificate_installationId_idx`(`installationId`),
    INDEX `license_certificate_tenantCode_idx`(`tenantCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `offline_sync_batch` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `deviceId` VARCHAR(191) NOT NULL,
    `clientSequence` BIGINT NOT NULL,
    `payload` JSON NOT NULL,
    `status` VARCHAR(191) NOT NULL,
    `errorDetail` VARCHAR(191) NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `offline_sync_batch_tenantId_companyId_idx`(`tenantId`, `companyId`),
    UNIQUE INDEX `offline_sync_batch_deviceId_clientSequence_key`(`deviceId`, `clientSequence`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `company_plugin` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `sector` VARCHAR(191) NOT NULL,
    `isEnabled` BOOLEAN NOT NULL DEFAULT true,
    `config` JSON NOT NULL,
    `activatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `company_plugin_companyId_idx`(`companyId`),
    UNIQUE INDEX `company_plugin_companyId_sector_key`(`companyId`, `sector`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_CompanyToEntityGroup` (
    `A` VARCHAR(191) NOT NULL,
    `B` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `_CompanyToEntityGroup_AB_unique`(`A`, `B`),
    INDEX `_CompanyToEntityGroup_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `account_tenantId_companyId_idx` ON `account`(`tenantId`, `companyId`);

-- CreateIndex
CREATE UNIQUE INDEX `account_companyId_code_key` ON `account`(`companyId`, `code`);

-- CreateIndex
CREATE INDEX `Attendance_checkIn_employeeId_idx` ON `attendance`(`checkIn`, `employeeId`);

-- CreateIndex
CREATE INDEX `AuditLog_action_createdAt_idx` ON `auditlog`(`action`, `createdAt`);

-- CreateIndex
CREATE INDEX `AuditLog_companyId_createdAt_idx` ON `auditlog`(`companyId`, `createdAt` DESC);

-- CreateIndex
CREATE INDEX `AuditLog_createdAt_idx` ON `auditlog`(`createdAt`);

-- CreateIndex
CREATE INDEX `BankAccount_accountType_idx` ON `bankaccount`(`accountType`);

-- CreateIndex
CREATE INDEX `BankAccount_accountStatus_idx` ON `bankaccount`(`accountStatus`);

-- CreateIndex
CREATE INDEX `banktransaction_companyId_idx` ON `banktransaction`(`companyId`);

-- CreateIndex
CREATE INDEX `banktransaction_categoryId_idx` ON `banktransaction`(`categoryId`);

-- CreateIndex
CREATE INDEX `Bill_companyId_status_idx` ON `bill`(`companyId`, `status`);

-- CreateIndex
CREATE INDEX `Bill_companyId_dueDate_idx` ON `bill`(`companyId`, `dueDate`);

-- CreateIndex
CREATE INDEX `billpayment_gatewayRef_idx` ON `billpayment`(`gatewayRef`);

-- CreateIndex
CREATE INDEX `BusinessLoan_companyId_idx` ON `businessloan`(`companyId`);

-- CreateIndex
CREATE UNIQUE INDEX `company_tin_key` ON `company`(`tin`);

-- CreateIndex
CREATE UNIQUE INDEX `company_apiKey_key` ON `company`(`apiKey`);

-- CreateIndex
CREATE INDEX `company_tin_idx` ON `company`(`tin`);

-- CreateIndex
CREATE INDEX `company_subdomain_idx` ON `company`(`subdomain`);

-- CreateIndex
CREATE INDEX `CustomerInteraction_companyId_idx` ON `customerinteraction`(`companyId`);

-- CreateIndex
CREATE INDEX `CustomerLoyalty_companyId_idx` ON `customerloyalty`(`companyId`);

-- CreateIndex
CREATE UNIQUE INDEX `Department_name_companyId_key` ON `department`(`name`, `companyId`);

-- CreateIndex
CREATE INDEX `disasterfundcontribution_companyId_idx` ON `disasterfundcontribution`(`companyId`);

-- CreateIndex
CREATE UNIQUE INDEX `eims_registration_companyId_invoiceId_key` ON `eims_registration`(`companyId`, `invoiceId`);

-- CreateIndex
CREATE INDEX `Employee_companyId_payrollStatus_idx` ON `employee`(`companyId`, `payrollStatus`);

-- CreateIndex
CREATE UNIQUE INDEX `incometaxfiling_companyId_fiscalYear_key` ON `incometaxfiling`(`companyId`, `fiscalYear`);

-- CreateIndex
CREATE INDEX `Investment_companyId_idx` ON `investment`(`companyId`);

-- CreateIndex
CREATE INDEX `Invoice_companyId_status_dueDate_idx` ON `invoice`(`companyId`, `status`, `dueDate`);

-- CreateIndex
CREATE INDEX `Invoice_companyId_date_idx` ON `invoice`(`companyId`, `date` DESC);

-- CreateIndex
CREATE UNIQUE INDEX `invoice_invoiceNumber_companyId_key` ON `invoice`(`invoiceNumber`, `companyId`);

-- CreateIndex
CREATE INDEX `InvoiceActivity_companyId_idx` ON `invoiceactivity`(`companyId`);

-- CreateIndex
CREATE INDEX `InvoicePayment_gatewayRef_idx` ON `invoicepayment`(`gatewayRef`);

-- CreateIndex
CREATE INDEX `iot_fiscal_event_companyId_period_idx` ON `iot_fiscal_event`(`companyId`, `period`);

-- CreateIndex
CREATE INDEX `iot_fiscal_event_deviceId_period_idx` ON `iot_fiscal_event`(`deviceId`, `period`);

-- CreateIndex
CREATE INDEX `item_tenantId_companyId_idx` ON `item`(`tenantId`, `companyId`);

-- CreateIndex
CREATE UNIQUE INDEX `item_companyId_sku_key` ON `item`(`companyId`, `sku`);

-- CreateIndex
CREATE INDEX `ItemVariant_companyId_idx` ON `itemvariant`(`companyId`);

-- CreateIndex
CREATE UNIQUE INDEX `journalentry_idempotencyKey_key` ON `journalentry`(`idempotencyKey`);

-- CreateIndex
CREATE UNIQUE INDEX `journalentry_reversedById_key` ON `journalentry`(`reversedById`);

-- CreateIndex
CREATE INDEX `journalentry_tenantId_companyId_postingDate_idx` ON `journalentry`(`tenantId`, `companyId`, `postingDate`);

-- CreateIndex
CREATE UNIQUE INDEX `journalentry_companyId_entryNumber_key` ON `journalentry`(`companyId`, `entryNumber`);

-- CreateIndex
CREATE UNIQUE INDEX `journalentry_companyId_sequenceNo_key` ON `journalentry`(`companyId`, `sequenceNo`);

-- CreateIndex
CREATE INDEX `journalline_tenantId_companyId_accountId_idx` ON `journalline`(`tenantId`, `companyId`, `accountId`);

-- CreateIndex
CREATE INDEX `journalline_fundId_grantId_budgetVoteId_projectId_idx` ON `journalline`(`fundId`, `grantId`, `budgetVoteId`, `projectId`);

-- CreateIndex
CREATE INDEX `Leave_status_dates_idx` ON `leave`(`status`, `startDate`, `endDate`);

-- CreateIndex
CREATE INDEX `LoanRepayment_companyId_idx` ON `loanrepayment`(`companyId`);

-- CreateIndex
CREATE INDEX `Notification_companyId_idx` ON `notification`(`companyId`);

-- CreateIndex
CREATE INDEX `NotificationCampaign_companyId_idx` ON `notificationcampaign`(`companyId`);

-- CreateIndex
CREATE UNIQUE INDEX `notificationtemplate_name_companyId_key` ON `notificationtemplate`(`name`, `companyId`);

-- CreateIndex
CREATE INDEX `PaymentBatchItem_companyId_idx` ON `paymentbatchitem`(`companyId`);

-- CreateIndex
CREATE INDEX `SalesOrderCreditNoteItem_companyId_idx` ON `sales_order_credit_note_item`(`companyId`);

-- CreateIndex
CREATE INDEX `SalesOrderLine_companyId_idx` ON `sales_order_line`(`companyId`);

-- CreateIndex
CREATE INDEX `setting_category_sortOrder_idx` ON `setting_category`(`sortOrder`);

-- CreateIndex
CREATE UNIQUE INDEX `setting_group_categoryId_key_key` ON `setting_group`(`categoryId`, `key`);

-- CreateIndex
CREATE INDEX `StockTransaction_companyId_idx` ON `stocktransaction`(`companyId`);

-- CreateIndex
CREATE INDEX `TicketReply_companyId_idx` ON `ticket_reply`(`companyId`);

-- CreateIndex
CREATE INDEX `TransferOrderItem_companyId_idx` ON `transferorderitem`(`companyId`);

-- CreateIndex
CREATE INDEX `vat_filing_record_auditCertificateId_idx` ON `vat_filing_record`(`auditCertificateId`);

-- CreateIndex
CREATE UNIQUE INDEX `vatfiling_companyId_period_key` ON `vatfiling`(`companyId`, `period`);

-- Collation normalization (manual patch, not generator output): the
-- hand-written 20260825150000/20260825160000 migrations created these
-- four tables with utf8mb4_general_ci while Prisma-managed tables use
-- utf8mb4_unicode_ci. MySQL rejects FKs across different collations
-- (errno 150), and Prisma's diff does not model collation. This must
-- run after the DropForeignKey section above (their id columns are
-- still FK-referenced until then) and before AddForeignKey below.
-- Also removed: the 19 generated `RENAME INDEX` statements (cosmetic
-- index-name normalization of hand-written indexes). MariaDB 10.4
-- (XAMPP dev) has no RENAME INDEX syntax (added in 10.5.2); the
-- indexes keep their original names with no functional effect.
ALTER TABLE `accreditation_checklist` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `accreditation_item` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `master_compliance_checklist` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `master_compliance_item` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `account` ADD CONSTRAINT `account_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_app_access` ADD CONSTRAINT `role_app_access_appId_fkey` FOREIGN KEY (`appId`) REFERENCES `app`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_app` ADD CONSTRAINT `user_app_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_app` ADD CONSTRAINT `user_app_appId_fkey` FOREIGN KEY (`appId`) REFERENCES `app`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `auditlog` ADD CONSTRAINT `AuditLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bankfeed` ADD CONSTRAINT `bankfeed_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bankfeed` ADD CONSTRAINT `bankfeed_bankAccountId_fkey` FOREIGN KEY (`bankAccountId`) REFERENCES `bankaccount`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `banktransaction` ADD CONSTRAINT `banktransaction_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bankfxrate` ADD CONSTRAINT `bankfxrate_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `banktransactionfx` ADD CONSTRAINT `banktransactionfx_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `banktransactionfx` ADD CONSTRAINT `banktransactionfx_bankTransactionId_fkey` FOREIGN KEY (`bankTransactionId`) REFERENCES `banktransaction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bankmatchingrule` ADD CONSTRAINT `bankmatchingrule_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `debitnote` ADD CONSTRAINT `debitnote_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reconciliation_period` ADD CONSTRAINT `reconciliation_period_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reconciliation_period` ADD CONSTRAINT `reconciliation_period_bankAccountId_fkey` FOREIGN KEY (`bankAccountId`) REFERENCES `bankaccount`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reconciliation_report` ADD CONSTRAINT `reconciliation_report_periodId_fkey` FOREIGN KEY (`periodId`) REFERENCES `reconciliation_period`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reconciliation_report` ADD CONSTRAINT `reconciliation_report_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fiscal_period` ADD CONSTRAINT `fiscal_period_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `company` ADD CONSTRAINT `company_sectorTemplateId_fkey` FOREIGN KEY (`sectorTemplateId`) REFERENCES `sector_template`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `company` ADD CONSTRAINT `company_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `custom_field` ADD CONSTRAINT `custom_field_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `custom_field_value` ADD CONSTRAINT `custom_field_value_customFieldId_fkey` FOREIGN KEY (`customFieldId`) REFERENCES `custom_field`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `custom_field_value` ADD CONSTRAINT `custom_field_value_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `party` ADD CONSTRAINT `party_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `disasterfundcontribution` ADD CONSTRAINT `disasterfundcontribution_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee` ADD CONSTRAINT `Employee_departmentId_fkey` FOREIGN KEY (`departmentId`) REFERENCES `department`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedulecdeclaration` ADD CONSTRAINT `schedulecdeclaration_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice` ADD CONSTRAINT `invoice_dispatchDocketId_fkey` FOREIGN KEY (`dispatchDocketId`) REFERENCES `dispatch_docket`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoiceitem` ADD CONSTRAINT `InvoiceItem_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `item`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoicepayment` ADD CONSTRAINT `invoicepayment_bankTransactionId_fkey` FOREIGN KEY (`bankTransactionId`) REFERENCES `banktransaction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `billpayment` ADD CONSTRAINT `billpayment_bankTransactionId_fkey` FOREIGN KEY (`bankTransactionId`) REFERENCES `banktransaction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `item` ADD CONSTRAINT `item_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `item` ADD CONSTRAINT `item_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `itemgroup`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `item` ADD CONSTRAINT `item_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `warehouse`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `warehousestock` ADD CONSTRAINT `WarehouseStock_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `item`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `warehousestock` ADD CONSTRAINT `WarehouseStock_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `warehouse`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journalentry` ADD CONSTRAINT `journalentry_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journalline` ADD CONSTRAINT `journalline_journalEntryId_fkey` FOREIGN KEY (`journalEntryId`) REFERENCES `journalentry`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journalline` ADD CONSTRAINT `journalline_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journalline` ADD CONSTRAINT `journalline_costCenterId_fkey` FOREIGN KEY (`costCenterId`) REFERENCES `cost_center`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ledgerentry` ADD CONSTRAINT `ledgerentry_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ledgerentry` ADD CONSTRAINT `ledgerentry_journalEntryId_fkey` FOREIGN KEY (`journalEntryId`) REFERENCES `journalentry`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ledgerentry` ADD CONSTRAINT `ledgerentry_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ledgermappingrule` ADD CONSTRAINT `ledgermappingrule_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fiscalyear` ADD CONSTRAINT `fiscalyear_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fiscalyear` ADD CONSTRAINT `fiscalyear_closingEntryId_fkey` FOREIGN KEY (`closingEntryId`) REFERENCES `journalentry`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fiscalyear` ADD CONSTRAINT `fiscalyear_openingEntryId_fkey` FOREIGN KEY (`openingEntryId`) REFERENCES `journalentry`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification` ADD CONSTRAINT `Notification_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notificationcampaign` ADD CONSTRAINT `NotificationCampaign_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notificationtemplate` ADD CONSTRAINT `notificationtemplate_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `paymentbatchitem` ADD CONSTRAINT `PaymentBatchItem_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vatdeclaration` ADD CONSTRAINT `vatdeclaration_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vatlineitem` ADD CONSTRAINT `vatlineitem_declarationId_fkey` FOREIGN KEY (`declarationId`) REFERENCES `vatdeclaration`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `taxauditlog` ADD CONSTRAINT `taxauditlog_declarationId_fkey` FOREIGN KEY (`declarationId`) REFERENCES `vatdeclaration`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pettycashtransaction` ADD CONSTRAINT `pettycashtransaction_fundId_fkey` FOREIGN KEY (`fundId`) REFERENCES `pettycashfund`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `grnitem` ADD CONSTRAINT `grnitem_grnId_fkey` FOREIGN KEY (`grnId`) REFERENCES `goodsreceivednote`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `scanned_bill` ADD CONSTRAINT `scanned_bill_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `workflow_task_run` ADD CONSTRAINT `workflow_task_run_runId_fkey` FOREIGN KEY (`runId`) REFERENCES `workflow_run`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `setting_group` ADD CONSTRAINT `setting_group_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `setting_category`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `setting` ADD CONSTRAINT `setting_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `setting_category`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `setting` ADD CONSTRAINT `setting_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `setting_group`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `setting` ADD CONSTRAINT `setting_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `company_module` ADD CONSTRAINT `company_module_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `setting_value` ADD CONSTRAINT `setting_value_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tax_rate` ADD CONSTRAINT `tax_rate_compoundParentId_fkey` FOREIGN KEY (`compoundParentId`) REFERENCES `tax_rate`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `permission` ADD CONSTRAINT `permission_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_definition` ADD CONSTRAINT `role_definition_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permission` ADD CONSTRAINT `role_permission_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `role_definition`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permission` ADD CONSTRAINT `role_permission_permissionId_fkey` FOREIGN KEY (`permissionId`) REFERENCES `permission`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_role` ADD CONSTRAINT `user_role_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_role` ADD CONSTRAINT `user_role_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `role_definition`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vendor_payment` ADD CONSTRAINT `vendor_payment_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vendor_payment` ADD CONSTRAINT `VendorPayment_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `vendor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vendor_payment` ADD CONSTRAINT `vendor_payment_billId_fkey` FOREIGN KEY (`billId`) REFERENCES `bill`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vendor_payment` ADD CONSTRAINT `vendor_payment_journalEntryId_fkey` FOREIGN KEY (`journalEntryId`) REFERENCES `journalentry`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pipeline` ADD CONSTRAINT `pipeline_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pipeline` ADD CONSTRAINT `pipeline_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pipeline` ADD CONSTRAINT `pipeline_stageId_fkey` FOREIGN KEY (`stageId`) REFERENCES `pipeline_stage`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `trade_shipment_step` ADD CONSTRAINT `trade_shipment_step_shipmentId_fkey` FOREIGN KEY (`shipmentId`) REFERENCES `trade_shipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `trade_document` ADD CONSTRAINT `trade_document_shipmentId_fkey` FOREIGN KEY (`shipmentId`) REFERENCES `trade_shipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `forex_approval` ADD CONSTRAINT `forex_approval_shipmentId_fkey` FOREIGN KEY (`shipmentId`) REFERENCES `trade_shipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_task` ADD CONSTRAINT `project_task_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_task` ADD CONSTRAINT `project_task_milestoneId_fkey` FOREIGN KEY (`milestoneId`) REFERENCES `project_milestone`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_milestone` ADD CONSTRAINT `project_milestone_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_timesheet` ADD CONSTRAINT `project_timesheet_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_timesheet` ADD CONSTRAINT `project_timesheet_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `project_task`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_activity` ADD CONSTRAINT `project_activity_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_activity` ADD CONSTRAINT `project_activity_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `project_task`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_activity` ADD CONSTRAINT `project_activity_milestoneId_fkey` FOREIGN KEY (`milestoneId`) REFERENCES `project_milestone`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_comment` ADD CONSTRAINT `project_comment_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `project_task`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_comment` ADD CONSTRAINT `project_comment_milestoneId_fkey` FOREIGN KEY (`milestoneId`) REFERENCES `project_milestone`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_comment` ADD CONSTRAINT `project_comment_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `project_comment`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_attachment` ADD CONSTRAINT `project_attachment_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `project_task`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_attachment` ADD CONSTRAINT `project_attachment_milestoneId_fkey` FOREIGN KEY (`milestoneId`) REFERENCES `project_milestone`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_timer` ADD CONSTRAINT `project_timer_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_timer` ADD CONSTRAINT `project_timer_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `project_task`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_financial_link` ADD CONSTRAINT `project_financial_link_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_financial_link` ADD CONSTRAINT `project_financial_link_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `project_task`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `monetization_subscription` ADD CONSTRAINT `monetization_subscription_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `monetization_subscription` ADD CONSTRAINT `monetization_subscription_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `monetization_product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `monetization_purchase` ADD CONSTRAINT `monetization_purchase_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `monetization_purchase` ADD CONSTRAINT `monetization_purchase_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `monetization_product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `monetization_trial` ADD CONSTRAINT `monetization_trial_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `monetization_trial` ADD CONSTRAINT `monetization_trial_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `monetization_product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `monetization_entitlement` ADD CONSTRAINT `monetization_entitlement_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `subscription_update` ADD CONSTRAINT `subscription_update_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `budget` ADD CONSTRAINT `budget_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `account`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `property_assessment` ADD CONSTRAINT `property_assessment_propertyId_fkey` FOREIGN KEY (`propertyId`) REFERENCES `property_record`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gratuity_record` ADD CONSTRAINT `gratuity_record_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employee`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `accrual_posting` ADD CONSTRAINT `AccrualPosting_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `accrual_posting` ADD CONSTRAINT `accrual_posting_accrualId_fkey` FOREIGN KEY (`accrualId`) REFERENCES `accrual_prepayment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `graduate_tax_employee` ADD CONSTRAINT `graduate_tax_employee_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employee`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `graduate_tax_deduction` ADD CONSTRAINT `graduate_tax_deduction_graduateTaxId_fkey` FOREIGN KEY (`graduateTaxId`) REFERENCES `graduate_tax_employee`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loss_utilization` ADD CONSTRAINT `loss_utilization_lossId_fkey` FOREIGN KEY (`lossId`) REFERENCES `tax_loss_carryforward`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `offline_invoice_queue` ADD CONSTRAINT `offline_invoice_queue_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `offline_device_registry` ADD CONSTRAINT `offline_device_registry_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `iot_telemetry` ADD CONSTRAINT `iot_telemetry_deviceId_fkey` FOREIGN KEY (`deviceId`) REFERENCES `iot_device`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `iot_alert` ADD CONSTRAINT `iot_alert_deviceId_fkey` FOREIGN KEY (`deviceId`) REFERENCES `iot_device`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ota_update_job` ADD CONSTRAINT `ota_update_job_deviceId_fkey` FOREIGN KEY (`deviceId`) REFERENCES `iot_device`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `iot_billing_trigger` ADD CONSTRAINT `iot_billing_trigger_deviceId_fkey` FOREIGN KEY (`deviceId`) REFERENCES `iot_device`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `company_tax_profile` ADD CONSTRAINT `company_tax_profile_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_order_line` ADD CONSTRAINT `SalesOrderLine_SalesOrderId_fkey` FOREIGN KEY (`SalesOrderId`) REFERENCES `sales_order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_order_ship_to_address` ADD CONSTRAINT `sales_order_ship_to_address_SalesOrderId_fkey` FOREIGN KEY (`SalesOrderId`) REFERENCES `sales_order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `dispatch_docket` ADD CONSTRAINT `dispatch_docket_SalesOrderId_fkey` FOREIGN KEY (`SalesOrderId`) REFERENCES `sales_order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `dispatch_docket_line` ADD CONSTRAINT `dispatch_docket_line_DispatchDocketId_fkey` FOREIGN KEY (`DispatchDocketId`) REFERENCES `dispatch_docket`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `dispatch_docket_line` ADD CONSTRAINT `dispatch_docket_line_SalesOrderLineId_fkey` FOREIGN KEY (`SalesOrderLineId`) REFERENCES `sales_order_line`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `delivery_performance` ADD CONSTRAINT `delivery_performance_SalesOrderId_fkey` FOREIGN KEY (`SalesOrderId`) REFERENCES `sales_order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `delivery_performance` ADD CONSTRAINT `delivery_performance_DispatchDocketId_fkey` FOREIGN KEY (`DispatchDocketId`) REFERENCES `dispatch_docket`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_demand_by_order` ADD CONSTRAINT `stock_demand_by_order_salesOrderId_fkey` FOREIGN KEY (`salesOrderId`) REFERENCES `sales_order`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_demand_by_order` ADD CONSTRAINT `stock_demand_by_order_dispatchDocketId_fkey` FOREIGN KEY (`dispatchDocketId`) REFERENCES `dispatch_docket`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_order_credit_note` ADD CONSTRAINT `sales_order_credit_note_SalesOrderId_fkey` FOREIGN KEY (`SalesOrderId`) REFERENCES `sales_order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_order_credit_note_item` ADD CONSTRAINT `SalesOrderCreditNoteItem_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_order_credit_note_item` ADD CONSTRAINT `sales_order_credit_note_item_CreditNoteId_fkey` FOREIGN KEY (`CreditNoteId`) REFERENCES `sales_order_credit_note`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_order_credit_note_item` ADD CONSTRAINT `sales_order_credit_note_item_SalesOrderLineId_fkey` FOREIGN KEY (`SalesOrderLineId`) REFERENCES `sales_order_line`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `performance_obligation` ADD CONSTRAINT `performance_obligation_snapshotId_fkey` FOREIGN KEY (`snapshotId`) REFERENCES `contract_snapshot`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `revenue_allocation` ADD CONSTRAINT `revenue_allocation_snapshotId_fkey` FOREIGN KEY (`snapshotId`) REFERENCES `contract_snapshot`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `revenue_allocation` ADD CONSTRAINT `revenue_allocation_obligationId_fkey` FOREIGN KEY (`obligationId`) REFERENCES `performance_obligation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recognition_schedule_row` ADD CONSTRAINT `recognition_schedule_row_snapshotId_fkey` FOREIGN KEY (`snapshotId`) REFERENCES `contract_snapshot`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recognition_schedule_row` ADD CONSTRAINT `recognition_schedule_row_obligationId_fkey` FOREIGN KEY (`obligationId`) REFERENCES `performance_obligation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recognition_schedule_row` ADD CONSTRAINT `recognition_schedule_row_allocationId_fkey` FOREIGN KEY (`allocationId`) REFERENCES `revenue_allocation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ifrs_gl_journal` ADD CONSTRAINT `ifrs_gl_journal_contractVersionSnapshotId_fkey` FOREIGN KEY (`contractVersionSnapshotId`) REFERENCES `contract_snapshot`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ifrs_gl_journal` ADD CONSTRAINT `ifrs_gl_journal_allocationTableId_fkey` FOREIGN KEY (`allocationTableId`) REFERENCES `revenue_allocation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ifrs_gl_journal` ADD CONSTRAINT `ifrs_gl_journal_scheduleRowId_fkey` FOREIGN KEY (`scheduleRowId`) REFERENCES `recognition_schedule_row`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `remeasurement_journal` ADD CONSTRAINT `remeasurement_journal_modificationId_fkey` FOREIGN KEY (`modificationId`) REFERENCES `lease_modification`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `software_work_item` ADD CONSTRAINT `software_work_item_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `software_asset`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `capitalization_decision` ADD CONSTRAINT `capitalization_decision_workItemId_fkey` FOREIGN KEY (`workItemId`) REFERENCES `software_work_item`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `software_amortization_row` ADD CONSTRAINT `software_amortization_row_softwareAssetId_fkey` FOREIGN KEY (`softwareAssetId`) REFERENCES `software_asset`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bom_header` ADD CONSTRAINT `bom_header_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bom_line` ADD CONSTRAINT `bom_line_BomHeaderId_fkey` FOREIGN KEY (`BomHeaderId`) REFERENCES `bom_header`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `module_setting` ADD CONSTRAINT `module_setting_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `verified_ledger_state` ADD CONSTRAINT `verified_ledger_state_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `webhook_endpoint` ADD CONSTRAINT `webhook_endpoint_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `webhook_delivery` ADD CONSTRAINT `webhook_delivery_webhookId_fkey` FOREIGN KEY (`webhookId`) REFERENCES `webhook_endpoint`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_tracking` ADD CONSTRAINT `financial_tracking_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `geographic_tax_rule` ADD CONSTRAINT `geographic_tax_rule_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ocr_extraction` ADD CONSTRAINT `ocr_extraction_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receipt_storage` ADD CONSTRAINT `receipt_storage_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `multi_currency_exception` ADD CONSTRAINT `multi_currency_exception_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `dual_node_verification` ADD CONSTRAINT `dual_node_verification_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `asset_liability_loop` ADD CONSTRAINT `asset_liability_loop_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `profile_metadata_scope` ADD CONSTRAINT `profile_metadata_scope_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `profile_metadata` ADD CONSTRAINT `profile_metadata_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `profile_metadata` ADD CONSTRAINT `profile_metadata_scopeId_fkey` FOREIGN KEY (`scopeId`) REFERENCES `profile_metadata_scope`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payroll_deduction_calculation` ADD CONSTRAINT `payroll_deduction_calculation_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_payout` ADD CONSTRAINT `batch_payout_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `entity` ADD CONSTRAINT `entity_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movement` ADD CONSTRAINT `stock_movement_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_receipt` ADD CONSTRAINT `purchase_receipt_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bank_statement_line` ADD CONSTRAINT `bank_statement_line_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sync_queue` ADD CONSTRAINT `sync_queue_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `period_close` ADD CONSTRAINT `period_close_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `iot_fiscal_event` ADD CONSTRAINT `iot_fiscal_event_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wht_withholding` ADD CONSTRAINT `wht_withholding_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payroll_line` ADD CONSTRAINT `payroll_line_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `feature_entitlement` ADD CONSTRAINT `feature_entitlement_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ecl_provision` ADD CONSTRAINT `ecl_provision_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ifrs15_schedule` ADD CONSTRAINT `ifrs15_schedule_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fixed_asset_disposal` ADD CONSTRAINT `fixed_asset_disposal_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fx_rate` ADD CONSTRAINT `fx_rate_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `entity_group` ADD CONSTRAINT `entity_group_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `entity_group`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `elimination_entry` ADD CONSTRAINT `elimination_entry_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `translation_reserve` ADD CONSTRAINT `translation_reserve_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `report_definition` ADD CONSTRAINT `report_definition_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `report_line` ADD CONSTRAINT `report_line_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `app_installation` ADD CONSTRAINT `app_installation_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `app_installation` ADD CONSTRAINT `app_installation_appId_fkey` FOREIGN KEY (`appId`) REFERENCES `app`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `module_download_job` ADD CONSTRAINT `module_download_job_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_assessment` ADD CONSTRAINT `security_assessment_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_scan` ADD CONSTRAINT `security_scan_assessmentId_fkey` FOREIGN KEY (`assessmentId`) REFERENCES `security_assessment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_finding` ADD CONSTRAINT `security_finding_assessmentId_fkey` FOREIGN KEY (`assessmentId`) REFERENCES `security_assessment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `security_finding` ADD CONSTRAINT `security_finding_scanId_fkey` FOREIGN KEY (`scanId`) REFERENCES `security_scan`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cyber_audit` ADD CONSTRAINT `cyber_audit_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cyber_audit_metric` ADD CONSTRAINT `cyber_audit_metric_auditId_fkey` FOREIGN KEY (`auditId`) REFERENCES `cyber_audit`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cyber_audit_finding` ADD CONSTRAINT `cyber_audit_finding_auditId_fkey` FOREIGN KEY (`auditId`) REFERENCES `cyber_audit`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `master_compliance_checklist` ADD CONSTRAINT `master_compliance_checklist_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `master_compliance_item` ADD CONSTRAINT `master_compliance_item_checklistId_fkey` FOREIGN KEY (`checklistId`) REFERENCES `master_compliance_checklist`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `accreditation_checklist` ADD CONSTRAINT `accreditation_checklist_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `accreditation_item` ADD CONSTRAINT `accreditation_item_checklistId_fkey` FOREIGN KEY (`checklistId`) REFERENCES `accreditation_checklist`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `license_activation` ADD CONSTRAINT `license_activation_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_certificate` ADD CONSTRAINT `audit_certificate_engagementId_fkey` FOREIGN KEY (`engagementId`) REFERENCES `statutory_audit_engagement`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `interim_payment_certificate` ADD CONSTRAINT `interim_payment_certificate_contractId_fkey` FOREIGN KEY (`contractId`) REFERENCES `construction_contract`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `teller_drawer` ADD CONSTRAINT `teller_drawer_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `bank_branch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `budget_vote` ADD CONSTRAINT `budget_vote_fundId_fkey` FOREIGN KEY (`fundId`) REFERENCES `gov_fund`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `encumbrance` ADD CONSTRAINT `encumbrance_budgetVoteId_fkey` FOREIGN KEY (`budgetVoteId`) REFERENCES `budget_vote`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `work_order` ADD CONSTRAINT `work_order_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `work_order` ADD CONSTRAINT `work_order_bomId_fkey` FOREIGN KEY (`bomId`) REFERENCES `bill_of_materials`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `work_order` ADD CONSTRAINT `work_order_workCenterId_fkey` FOREIGN KEY (`workCenterId`) REFERENCES `work_center`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `production_run` ADD CONSTRAINT `production_run_workOrderId_fkey` FOREIGN KEY (`workOrderId`) REFERENCES `work_order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `grant_agreement` ADD CONSTRAINT `grant_agreement_donorId_fkey` FOREIGN KEY (`donorId`) REFERENCES `donor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `grant_budget_line` ADD CONSTRAINT `grant_budget_line_grantId_fkey` FOREIGN KEY (`grantId`) REFERENCES `grant_agreement`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `boq_item` ADD CONSTRAINT `boq_item_contractId_fkey` FOREIGN KEY (`contractId`) REFERENCES `construction_contract`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `subcontract` ADD CONSTRAINT `subcontract_contractId_fkey` FOREIGN KEY (`contractId`) REFERENCES `construction_contract`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `site_timesheet_equipment` ADD CONSTRAINT `site_timesheet_equipment_contractId_fkey` FOREIGN KEY (`contractId`) REFERENCES `construction_contract`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pos_shift` ADD CONSTRAINT `pos_shift_terminalId_fkey` FOREIGN KEY (`terminalId`) REFERENCES `pos_terminal`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `license_certificate` ADD CONSTRAINT `license_certificate_installationId_fkey` FOREIGN KEY (`installationId`) REFERENCES `system_installation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `company_plugin` ADD CONSTRAINT `company_plugin_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CompanyToEntityGroup` ADD CONSTRAINT `_CompanyToEntityGroup_A_fkey` FOREIGN KEY (`A`) REFERENCES `company`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CompanyToEntityGroup` ADD CONSTRAINT `_CompanyToEntityGroup_B_fkey` FOREIGN KEY (`B`) REFERENCES `entity_group`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;




















