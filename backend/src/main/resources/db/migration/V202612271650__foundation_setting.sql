CREATE TABLE setting (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  version BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  name VARCHAR(100) NOT NULL,
  setting_value VARCHAR(255) NOT NULL,
  CONSTRAINT uk_setting_name UNIQUE (name)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_polish_as_ci;
