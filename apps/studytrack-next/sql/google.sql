-- Apply only to an explicitly approved isolated or shared database.
CREATE TABLE studytrack_google_attempts (
  state_hash BINARY(32) PRIMARY KEY,
  browser_hash BINARY(32) NOT NULL,
  nonce VARCHAR(43) CHARACTER SET ascii NOT NULL,
  verifier VARCHAR(43) CHARACTER SET ascii NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  INDEX google_attempt_expiry (expires_at)
) ENGINE=InnoDB;
