package pl.breakpoint.foundation;

/** One action somebody may do. Which role has which is decided in one place, the role. */
public enum Permission {
  STAFF_MANAGE,
  CATALOG_MANAGE,
  STOCK_MANAGE,
  STATISTICS_VIEW,
  REPORT_VIEW,
  REPORT_REGENERATE,
  SALE_CREATE,
  CUSTOMER_MANAGE,
  ORDER_VIEW,
  ORDER_STATUS_CHANGE,
  SALE_CORRECT,
  SERVICE_MANAGE,
  DISCOUNT_MANAGE,
  BREAK_MANAGE,
  SETTINGS_MANAGE
}
