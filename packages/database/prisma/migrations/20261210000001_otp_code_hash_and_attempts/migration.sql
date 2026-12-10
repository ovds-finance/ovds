-- OTP codes are now stored as SHA-256 hashes (64 hex chars) with a
-- failed-attempt counter. Pending plaintext codes are expired because
-- they cannot be matched against the hash at verification time.
UPDATE otp_code SET status = 'EXPIRED' WHERE status = 'PENDING';
ALTER TABLE otp_code MODIFY code VARCHAR(64) NOT NULL;
ALTER TABLE otp_code ADD COLUMN attempts INT NOT NULL DEFAULT 0;
