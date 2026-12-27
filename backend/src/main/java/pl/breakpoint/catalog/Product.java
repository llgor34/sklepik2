package pl.breakpoint.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import pl.breakpoint.foundation.BaseEntity;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.TaxRate;
import pl.breakpoint.foundation.values.Unit;

@Entity
@Table(name = "catalog_product")
class Product extends BaseEntity {

  private String name;
  private String code;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "category_id")
  private Category category;

  @Enumerated(EnumType.STRING)
  @JdbcTypeCode(SqlTypes.VARCHAR)
  private Unit unit;

  private Long price;
  private long cost;

  @Enumerated(EnumType.STRING)
  @JdbcTypeCode(SqlTypes.VARCHAR)
  private TaxRate taxRate;

  @Column(precision = 15, scale = 3)
  private BigDecimal stock;

  @Column(precision = 15, scale = 3)
  private BigDecimal lowStockLimit;

  private boolean active;

  protected Product() {}

  /** A new product is active. */
  Product(Details details) {
    change(details);
    this.active = true;
  }

  void change(Details details) {
    name = details.name();
    code = details.code();
    category = details.category();
    unit = details.amounts().unit();
    price = details.amounts().price() == null ? null : details.amounts().price().grosze();
    cost = details.amounts().cost().grosze();
    taxRate = details.taxRate();
    stock = details.amounts().stock().value();
    Quantity limit = details.amounts().lowStockLimit();
    lowStockLimit = limit == null ? null : limit.value();
  }

  void setActive(boolean wanted) {
    active = wanted;
  }

  String name() {
    return name;
  }

  String code() {
    return code;
  }

  Category category() {
    return category;
  }

  Unit unit() {
    return unit;
  }

  /** {@code null} for a product in grams or millilitres. */
  Money price() {
    return price == null ? null : Money.of(price);
  }

  /** For one piece, or for 100 g or 100 ml. */
  Money cost() {
    return Money.of(cost);
  }

  /** The cost of a quantity in the product's unit. */
  Money costOf(Quantity quantity) {
    return unit == Unit.PCS
        ? cost().times(quantity)
        : cost().times(quantity.value().movePointLeft(2));
  }

  TaxRate taxRate() {
    return taxRate;
  }

  Quantity stock() {
    return Quantity.of(stock);
  }

  Quantity lowStockLimit() {
    return lowStockLimit == null ? null : Quantity.of(lowStockLimit);
  }

  boolean active() {
    return active;
  }

  record Details(String name, String code, Category category, TaxRate taxRate, Amounts amounts) {}

  record Amounts(Unit unit, Money price, Money cost, Quantity stock, Quantity lowStockLimit) {}
}
