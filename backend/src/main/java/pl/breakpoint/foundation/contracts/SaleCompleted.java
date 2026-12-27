package pl.breakpoint.foundation.contracts;

import java.util.Objects;

/**
 * A sale was saved. It can arrive twice or out of order: a receiver must count each sale id and
 * revision only once. Publish inside the transaction that saves the sale; receive with {@code
 * ApplicationModuleListener}.
 */
public record SaleCompleted(SaleSnapshot sale) {

  public SaleCompleted {
    Objects.requireNonNull(sale, "sale");
  }
}
