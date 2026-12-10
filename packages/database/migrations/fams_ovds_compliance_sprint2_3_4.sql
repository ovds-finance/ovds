-- =============================================================================
-- FAMS+OVDS Compliance & Verification Framework
-- Sprint 2 / 3 / 4 — New Tables Migration
-- Apply after:  immutable_ledger_triggers.sql  (Sprint 2 triggers)
--
-- Creates the following tables in dependency order:
--   1. statutory_audit_engagement  — RSA public key store for auditor sign-off
--   2. audit_certificate           — immutable cryptographic sign-off records
--   3. universal_transaction       — three-way reconciliation (IRN / bank / VAT)
--   4. interim_payment_certificate — construction IPC with 2% WHT + retention
--   5. retention_receivable        — construction retention ledger
--   6. waybill                     — logistics digital waybill (input-VAT gate)
--
-- Engine: MySQL / MariaDB (InnoDB, utf8mb4)
-- Idempotent: uses IF NOT EXISTS throughout
-- =============================================================================

-- ── 1. Statutory Audit Engagement ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS statutory_audit_engagement (
    id                   VARCHAR(36)   NOT NULL PRIMARY KEY,
    companyId            VARCHAR(36)   NOT NULL,
    auditorTin           VARCHAR(20)   NOT NULL,
    auditorName          VARCHAR(200)  NOT NULL,
    firmName             VARCHAR(200)      NULL,
    engagementPeriod     VARCHAR(30)   NOT NULL,
    engagementType       VARCHAR(20)   NOT NULL DEFAULT 'EXTERNAL',
    -- PEM-encoded RSA-4096 or ECDSA public key for cryptographic sign-off.
    -- Stored as LONGTEXT; never logged or exposed in list endpoints.
    auditorPublicKey     LONGTEXT          NULL,
    keyAlgorithm         VARCHAR(30)   NOT NULL DEFAULT 'RSA-SHA512',
    status               VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE',
    authorizedByUserId   VARCHAR(36)       NULL,
    authorizedAt         DATETIME(3)       NULL,
    startDate            DATETIME(3)   NOT NULL,
    endDate              DATETIME(3)       NULL,
    createdAt            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updatedAt            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                           ON UPDATE CURRENT_TIMESTAMP(3),
    INDEX idx_sae_company   (companyId),
    INDEX idx_sae_auditor   (auditorTin),
    INDEX idx_sae_status    (companyId, status),
    INDEX idx_sae_endDate   (endDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Statutory audit engagements with auditor RSA public key for sign-off (FAMS+OVDS §4)';

-- ── 2. Audit Certificate ──────────────────────────────────────────────────────
-- Immutable once created.  Trigger below enforces this.
CREATE TABLE IF NOT EXISTS audit_certificate (
    id                   VARCHAR(36)   NOT NULL PRIMARY KEY,
    companyId            VARCHAR(36)   NOT NULL,
    filingId             VARCHAR(36)   NOT NULL,
    periodKey            VARCHAR(20)   NOT NULL,
    auditorTin           VARCHAR(20)   NOT NULL,
    declarationDigest    VARCHAR(64)   NOT NULL,
    -- Base64-encoded RSA or ECDSA signature over declarationDigest
    auditorSignature     LONGTEXT      NOT NULL,
    signatureAlgorithm   VARCHAR(30)   NOT NULL DEFAULT 'RSA-SHA512',
    signatureVerified    TINYINT(1)    NOT NULL DEFAULT 0,
    verifiedAt           DATETIME(3)       NULL,
    -- SHA-256 of the entire certificate row (tamper-evidence)
    certificateHash      VARCHAR(64)       NULL,
    engagementId         VARCHAR(36)       NULL,
    signedAt             DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    createdAt            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX idx_ac_company  (companyId),
    INDEX idx_ac_filing   (filingId),
    INDEX idx_ac_auditor  (auditorTin),
    INDEX idx_ac_period   (periodKey),
    CONSTRAINT fk_ac_engagement
        FOREIGN KEY (engagementId) REFERENCES statutory_audit_engagement(id)
        ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Cryptographic audit sign-off records — immutable (FAMS+OVDS §4 Step 5)';

-- Enforce immutability on audit_certificate
DROP TRIGGER IF EXISTS prevent_audit_certificate_update;
DELIMITER $$
CREATE TRIGGER prevent_audit_certificate_update
  BEFORE UPDATE ON audit_certificate
  FOR EACH ROW
  BEGIN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'IMMUTABLE: Audit certificates cannot be modified once created.';
  END$$
DELIMITER ;

DROP TRIGGER IF EXISTS prevent_audit_certificate_delete;
DELIMITER $$
CREATE TRIGGER prevent_audit_certificate_delete
  BEFORE DELETE ON audit_certificate
  FOR EACH ROW
  BEGIN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'IMMUTABLE: Audit certificates cannot be deleted (Proc. 983/2016).';
  END$$
DELIMITER ;

-- ── 3. Universal Transaction (Three-Way Reconciliation Bus) ──────────────────
CREATE TABLE IF NOT EXISTS universal_transaction (
    id                   VARCHAR(36)   NOT NULL PRIMARY KEY,
    companyId            VARCHAR(36)   NOT NULL,
    -- Leg 1: Commercial event
    irnRef               VARCHAR(64)       NULL,
    invoiceId            VARCHAR(36)       NULL,
    invoiceAmount        DECIMAL(18,2)     NULL,
    -- Leg 2: Financial settlement
    settlementRef        VARCHAR(200)      NULL,
    settlementAmount     DECIMAL(18,2)     NULL,
    settledAt            DATETIME(3)       NULL,
    -- Leg 3: Tax declaration
    vatPeriod            VARCHAR(7)        NULL,
    vatFilingId          VARCHAR(36)       NULL,
    vatAmount            DECIMAL(18,2)     NULL,
    -- Match status
    matchStatus          VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
    discrepancyNotes     LONGTEXT          NULL,
    resolvedBy           VARCHAR(100)      NULL,
    resolvedAt           DATETIME(3)       NULL,
    createdAt            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updatedAt            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                           ON UPDATE CURRENT_TIMESTAMP(3),
    INDEX idx_ut_company     (companyId),
    INDEX idx_ut_status      (companyId, matchStatus),
    INDEX idx_ut_irn         (irnRef),
    INDEX idx_ut_settlement  (settlementRef),
    INDEX idx_ut_period      (vatPeriod),
    INDEX idx_ut_invoice     (invoiceId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Universal transaction bus — three-way reconciliation (commercial/settlement/tax)';

-- ── 4. Interim Payment Certificate ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS interim_payment_certificate (
    id                   VARCHAR(36)   NOT NULL PRIMARY KEY,
    companyId            VARCHAR(36)   NOT NULL,
    projectId            VARCHAR(36)   NOT NULL,
    certificateNo        VARCHAR(50)   NOT NULL,
    milestoneId          VARCHAR(36)       NULL,
    cumulativeValue      DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    grossAmount          DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    retentionPct         DECIMAL(5,4)  NOT NULL DEFAULT 0.0500,
    retentionAmount      DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    -- 2% WHT on sub-contractor portion (FAMS+OVDS Framework §2 — Construction)
    whtAmount            DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    netPayable           DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    status               VARCHAR(20)   NOT NULL DEFAULT 'DRAFT',
    certifiedByTin       VARCHAR(20)       NULL,
    certifiedAt          DATETIME(3)       NULL,
    certSignature        LONGTEXT          NULL,
    documentHash         VARCHAR(64)       NULL,
    createdAt            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updatedAt            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                           ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uq_ipc_company_no (companyId, certificateNo),
    INDEX idx_ipc_project  (companyId, projectId),
    INDEX idx_ipc_status   (companyId, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Construction interim payment certificates with retention and 2% sub-contractor WHT';

-- ── 5. Retention Receivable ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS retention_receivable (
    id                   VARCHAR(36)   NOT NULL PRIMARY KEY,
    companyId            VARCHAR(36)   NOT NULL,
    projectId            VARCHAR(36)   NOT NULL,
    retentionHeld        DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    retentionReleased    DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    balance              DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    terms                TEXT              NULL,
    dlpExpiryAt          DATETIME(3)       NULL,
    createdAt            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updatedAt            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                           ON UPDATE CURRENT_TIMESTAMP(3),
    INDEX idx_rr_project   (companyId, projectId),
    INDEX idx_rr_dlp       (companyId, dlpExpiryAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Construction retention receivables (5-10% withheld per IPC, releasable after DLP)';

-- ── 6. Waybill ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS waybill (
    id                   VARCHAR(36)   NOT NULL PRIMARY KEY,
    companyId            VARCHAR(36)   NOT NULL,
    waybillNo            VARCHAR(50)   NOT NULL,
    transporterTin       VARCHAR(20)   NOT NULL,
    origin               VARCHAR(300)  NOT NULL,
    destination          VARCHAR(300)  NOT NULL,
    goodsDescription     VARCHAR(500)  NOT NULL,
    weightKg             DECIMAL(12,3)     NULL,
    packageCount         INT               NULL,
    declaredValue        DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    -- Linked commercial invoice IRN (gates input-VAT claim)
    linkedIrn            VARCHAR(64)       NULL,
    -- Linked VatInputLedger entry id
    vatInputLedgerId     VARCHAR(36)       NULL,
    status               VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
    documentHash         VARCHAR(64)       NULL,
    issuedAt             DATETIME(3)       NULL,
    deliveredAt          DATETIME(3)       NULL,
    createdAt            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updatedAt            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                           ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uq_wb_company_no (companyId, waybillNo),
    INDEX idx_wb_status    (companyId, status),
    INDEX idx_wb_transporter (transporterTin),
    INDEX idx_wb_irn       (linkedIrn)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Digital waybills — required for input-VAT claims on goods above ETB 10,000 (FAMS+OVDS §2)';

-- =============================================================================
-- RBAC NOTE: After running this migration, seed a TAX_INSPECTOR system role
-- row (if the roles table is seeded from SQL rather than application startup):
--
--   INSERT IGNORE INTO role (name, description)
--   VALUES ('TAX_INSPECTOR',
--           'MoR Tax Inspector — real-time read-only access to OVDS tax accounts');
-- =============================================================================
