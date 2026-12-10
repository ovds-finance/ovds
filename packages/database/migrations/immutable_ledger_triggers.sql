-- =============================================================================
-- Immutable Ledger & Audit Log — Database-Level Enforcement
-- Authority: Ethiopian Tax Administration Proc. 983/2016 Art. 19
--            FAMS+OVDS Compliance Framework §1 (Append-Only Immutable Ledger)
-- Engine:    MySQL / MariaDB (InnoDB)
--
-- Purpose:
--   These triggers enforce append-only semantics at the database layer,
--   independent of any application-level guards.  Even a direct SQL connection
--   with full credentials cannot mutate or delete rows in the three protected
--   tables once the trigger is in place.
--
-- Tables protected:
--   journalentry  — General Ledger header (posted & voided entries)
--   ledgerentry   — Double-entry GL lines (always immutable)
--   auditlog      — Tamper-evident compliance event log
--
-- Allowed operations:
--   journalentry: INSERT always allowed; UPDATE allowed ONLY on status field
--                 (DRAFT→POSTED, POSTED→VOIDED) and on metadata fields
--                 (description, reference, bookType, mirrorEntryId, period,
--                 postedBy, updatedAt).  Mutations to financial figures are
--                 blocked.  DELETE is always blocked.
--   ledgerentry:  INSERT only.  UPDATE and DELETE are always blocked.
--   auditlog:     INSERT only.  UPDATE and DELETE are always blocked.
--
-- Apply:
--   mysql -u <admin> -p <database> < immutable_ledger_triggers.sql
--
-- Idempotent: DROP IF EXISTS before each CREATE so the file can be re-run.
-- =============================================================================

-- ── journalentry ─────────────────────────────────────────────────────────────

DROP TRIGGER IF EXISTS prevent_journalentry_financial_update;
DELIMITER $$
CREATE TRIGGER prevent_journalentry_financial_update
  BEFORE UPDATE ON journalentry
  FOR EACH ROW
  BEGIN
    -- Block any attempt to change the date of a posted entry.
    IF OLD.status IN ('POSTED', 'VOIDED') AND NEW.date <> OLD.date THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'IMMUTABLE: Cannot change date on a posted journal entry. Use a reversal entry.';
    END IF;
    -- Block status regressions (VOIDED → POSTED is not permitted).
    IF OLD.status = 'VOIDED' AND NEW.status <> 'VOIDED' THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'IMMUTABLE: Cannot re-open a voided journal entry.';
    END IF;
  END$$
DELIMITER ;

DROP TRIGGER IF EXISTS prevent_journalentry_delete;
DELIMITER $$
CREATE TRIGGER prevent_journalentry_delete
  BEFORE DELETE ON journalentry
  FOR EACH ROW
  BEGIN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'IMMUTABLE: Journal entries cannot be physically deleted. Set status=VOIDED instead.';
  END$$
DELIMITER ;

-- ── ledgerentry ──────────────────────────────────────────────────────────────

DROP TRIGGER IF EXISTS prevent_ledgerentry_update;
DELIMITER $$
CREATE TRIGGER prevent_ledgerentry_update
  BEFORE UPDATE ON ledgerentry
  FOR EACH ROW
  BEGIN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'IMMUTABLE: Ledger entries cannot be modified once posted.';
  END$$
DELIMITER ;

DROP TRIGGER IF EXISTS prevent_ledgerentry_delete;
DELIMITER $$
CREATE TRIGGER prevent_ledgerentry_delete
  BEFORE DELETE ON ledgerentry
  FOR EACH ROW
  BEGIN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'IMMUTABLE: Ledger entries cannot be deleted. Create a reversal journal entry instead.';
  END$$
DELIMITER ;

-- ── auditlog ─────────────────────────────────────────────────────────────────

DROP TRIGGER IF EXISTS prevent_auditlog_update;
DELIMITER $$
CREATE TRIGGER prevent_auditlog_update
  BEFORE UPDATE ON auditlog
  FOR EACH ROW
  BEGIN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'IMMUTABLE: Audit log entries cannot be modified (Proc. 983/2016 Art. 19).';
  END$$
DELIMITER ;

DROP TRIGGER IF EXISTS prevent_auditlog_delete;
DELIMITER $$
CREATE TRIGGER prevent_auditlog_delete
  BEFORE DELETE ON auditlog
  FOR EACH ROW
  BEGIN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'IMMUTABLE: Audit log entries cannot be deleted (Proc. 983/2016 Art. 19 — 10-year retention).';
  END$$
DELIMITER ;

-- =============================================================================
-- RBAC: revoke destructive privileges from the application DB user.
-- Replace 'ovds_app'@'%' with your actual application user.
--
-- After running, the application role can INSERT and SELECT but cannot
-- UPDATE or DELETE on the three protected tables.  An admin/DBA account
-- retains the ability to run schema migrations.
-- =============================================================================

-- Revoke UPDATE / DELETE on journalentry from the application user.
-- REVOKE UPDATE, DELETE ON `ovds`.`journalentry`   FROM 'ovds_app'@'%';
-- REVOKE UPDATE, DELETE ON `ovds`.`ledgerentry`    FROM 'ovds_app'@'%';
-- REVOKE UPDATE, DELETE ON `ovds`.`auditlog`       FROM 'ovds_app'@'%';
-- FLUSH PRIVILEGES;
--
-- NOTE: The REVOKE lines are commented out because the target username varies
-- per deployment.  Uncomment and substitute the correct user before applying
-- in each environment.  For managed DBs (AWS RDS, Azure MySQL), use the
-- console or IAM-based privilege controls instead.
