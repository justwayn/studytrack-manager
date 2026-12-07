-- Apply only to an explicitly approved database with the legacy users/subscriptions tables.
CREATE TABLE studytrack_billing_checkout (
  user_id INT UNSIGNED PRIMARY KEY,
  attempt_id CHAR(36) CHARACTER SET ascii NOT NULL,
  plan ENUM('pro', 'ultra') NOT NULL,
  period ENUM('monthly', 'yearly') NOT NULL,
  currency ENUM('php', 'usd') NOT NULL,
  stripe_session_id VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NULL,
  created_epoch INT UNSIGNED NOT NULL,
  closed BOOLEAN NOT NULL DEFAULT 0,
  UNIQUE KEY billing_checkout_session (stripe_session_id),
  CONSTRAINT billing_checkout_user_fk FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE studytrack_billing_events (
  event_id VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  event_type VARCHAR(80) CHARACTER SET ascii NOT NULL,
  outcome ENUM('pending', 'processed', 'unmapped', 'conflict') NOT NULL DEFAULT 'pending',
  failures INT UNSIGNED NOT NULL DEFAULT 0,
  received_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at TIMESTAMP NULL
) ENGINE=InnoDB;

CREATE TABLE studytrack_billing_checks (
  subscription_id VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  customer_id VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  mode ENUM('test') NOT NULL,
  plan ENUM('pro', 'ultra') NOT NULL,
  eligible_until INT UNSIGNED NULL,
  checked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX billing_check_user (user_id, customer_id, mode, eligible_until),
  CONSTRAINT billing_check_user_fk FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;
