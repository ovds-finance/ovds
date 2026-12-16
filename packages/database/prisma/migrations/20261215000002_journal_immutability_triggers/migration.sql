-- MySQL immutability triggers for the kernel journalentry table.
-- POSTED entries are append-only: UPDATE/DELETE are rejected, and the
-- hash-chain fields (sequenceNo, previousHash, entryHash, idempotencyKey)
-- are immutable even on DRAFT rows. Corrections happen via reversal
-- entries (status REVERSED with reversedById), never by mutation.

DROP TRIGGER IF EXISTS `journalentry_before_update`;
DROP TRIGGER IF EXISTS `journalentry_before_delete`;

CREATE TRIGGER `journalentry_before_update`
BEFORE UPDATE ON `journalentry`
FOR EACH ROW
BEGIN
  -- The only permitted mutation of a POSTED entry is the void transition
  -- to REVERSED (POSTED -> REVERSED); all content stays immutable.
  IF OLD.`status` = 'POSTED' AND NEW.`status` <> 'REVERSED' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot modify POSTED journal entry';
  END IF;
  IF NOT (NEW.`sequenceNo` <=> OLD.`sequenceNo`) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot modify sequenceNo';
  END IF;
  IF NOT (NEW.`previousHash` <=> OLD.`previousHash`) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot modify previousHash';
  END IF;
  IF NOT (NEW.`entryHash` <=> OLD.`entryHash`) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot modify entryHash';
  END IF;
  IF NOT (NEW.`idempotencyKey` <=> OLD.`idempotencyKey`) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot modify idempotencyKey';
  END IF;
END;

CREATE TRIGGER `journalentry_before_delete`
BEFORE DELETE ON `journalentry`
FOR EACH ROW
BEGIN
  IF OLD.`status` = 'POSTED' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot delete POSTED journal entry';
  END IF;
END;
