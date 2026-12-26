-- Times are UTC (the session and Hibernate are pinned to UTC).
CREATE TABLE account (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  version BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  username VARCHAR(50) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL,
  active BOOLEAN NOT NULL,
  CONSTRAINT uk_account_username UNIQUE (username),
  CONSTRAINT ck_account_role CHECK (role IN ('ADMIN', 'MANAGER', 'CASHIER', 'KITCHEN'))
) CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_polish_as_ci;

-- One row per login: the family of its refresh tokens.
CREATE TABLE login_session (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  version BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  account_id BIGINT NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  ended_at DATETIME(6) NULL,
  CONSTRAINT fk_login_session_account FOREIGN KEY (account_id) REFERENCES account (id),
  INDEX ix_login_session_expires_at (expires_at)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_polish_as_ci;

CREATE TABLE refresh_token (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  version BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  session_id BIGINT NOT NULL,
  token_hash VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  used_at DATETIME(6) NULL,
  CONSTRAINT uk_refresh_token_hash UNIQUE (token_hash),
  CONSTRAINT fk_refresh_token_session FOREIGN KEY (session_id)
    REFERENCES login_session (id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_polish_as_ci;
