-- Apply only to an explicitly approved database after inspecting its existing users definition.
CREATE TABLE studytrack_identity_sessions (
  token_hash BINARY(32) PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  kind ENUM('auth', 'verify', 'reset') NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  otp_hash BINARY(32) NULL,
  otp_expires_at DATETIME(6) NULL,
  resend_at DATETIME(6) NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  rate_subject BINARY(32) NULL,
  INDEX identity_user_kind (user_id, kind),
  INDEX identity_expiry (expires_at),
  CONSTRAINT studytrack_identity_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE studytrack_identity_rates (
  rate_key BINARY(32) PRIMARY KEY,
  hits INT UNSIGNED NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  INDEX identity_rate_expiry (expires_at)
) ENGINE=InnoDB;
