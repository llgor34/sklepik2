package pl.breakpoint.catalog;

import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.TaxRate;
import pl.breakpoint.foundation.values.Unit;

record ProductResponse(
    long id,
    long version,
    String name,
    String code,
    CategoryResponse category,
    Unit unit,
    Money price,
    Money cost,
    TaxRate taxRate,
    Quantity stock,
    Quantity lowStockLimit,
    boolean active) {

  static ProductResponse of(Product product) {
    return new ProductResponse(
        product.id(),
        product.version(),
        product.name(),
        product.code(),
        CategoryResponse.of(product.category()),
        product.unit(),
        product.price(),
        product.cost(),
        product.taxRate(),
        product.stock(),
        product.lowStockLimit(),
        product.active());
  }
}
