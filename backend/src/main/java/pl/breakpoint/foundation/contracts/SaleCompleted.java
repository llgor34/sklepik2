package pl.breakpoint.foundation.contracts;

import java.util.Objects;

/**
 * A sale was saved. Publish inside the transaction that saves the sale; receive with {@code
 * ApplicationModuleListener}.
 *
 * <p>An event can arrive twice, late or out of order. A receiver that applies differences (stock)
 * counts every revision of a sale exactly once and never skips an older one. A receiver that keeps
 * the current state (statistics, orders) applies an event only if its revision is higher than the
 * stored one.
 */
public record SaleCompleted(SaleSnapshot sale) {

  public SaleCompleted {
    Objects.requireNonNull(sale, "sale");
  }
}
