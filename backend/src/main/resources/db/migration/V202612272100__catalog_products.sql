-- Quantities have 3 decimal places, money is whole grosze. Stock may be negative (spec §03).
CREATE TABLE catalog_category (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  version BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  name VARCHAR(100) NOT NULL,
  CONSTRAINT uk_catalog_category_name UNIQUE (name)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_polish_as_ci;

-- Only products counted in pieces have a price. The cost is for one piece, or per 100 g or 100 ml.
CREATE TABLE catalog_product (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  version BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(64) NOT NULL,
  category_id BIGINT NOT NULL,
  unit VARCHAR(10) NOT NULL,
  price BIGINT NULL,
  cost BIGINT NOT NULL,
  tax_rate VARCHAR(10) NOT NULL,
  stock DECIMAL(15, 3) NOT NULL,
  low_stock_limit DECIMAL(15, 3) NULL,
  active BOOLEAN NOT NULL,
  CONSTRAINT uk_catalog_product_code UNIQUE (code),
  CONSTRAINT fk_catalog_product_category FOREIGN KEY (category_id)
    REFERENCES catalog_category (id),
  CONSTRAINT ck_catalog_product_unit CHECK (unit IN ('PCS', 'G', 'ML')),
  CONSTRAINT ck_catalog_product_tax_rate
    CHECK (tax_rate IN ('VAT_23', 'VAT_8', 'VAT_5', 'VAT_0', 'EXEMPT')),
  CONSTRAINT ck_catalog_product_price CHECK ((unit = 'PCS') = (price IS NOT NULL)),
  CONSTRAINT ck_catalog_product_price_amount CHECK (price IS NULL OR price >= 0),
  CONSTRAINT ck_catalog_product_cost_amount CHECK (cost >= 0),
  CONSTRAINT ck_catalog_product_low_stock_limit
    CHECK (low_stock_limit IS NULL OR low_stock_limit >= 0)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_polish_as_ci;
