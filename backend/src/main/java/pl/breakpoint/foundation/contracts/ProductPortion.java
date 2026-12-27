package pl.breakpoint.foundation.contracts;

import java.util.Objects;
import pl.breakpoint.foundation.values.Quantity;

/** How much of a product is used, in the product's unit. */
public record ProductPortion(long productId, Quantity quantity) {

  public ProductPortion {
    Checks.positive(productId, "productId");
    Objects.requireNonNull(quantity, "quantity");
    if (!quantity.isPositive()) {
      throw new IllegalArgumentException("quantity must be positive");
    }
  }
}
