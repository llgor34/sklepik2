package pl.breakpoint.foundation.contracts;

import java.util.Objects;

/**
 * A saved sale was changed: the next revision of the same sale.
 *
 * <p>An event can arrive twice, late or out of order. A receiver that applies differences (stock)
 * counts every revision of a sale exactly once and never skips an older one. A receiver that keeps
 * the current state (statistics, orders) applies an event only if its revision is higher than the
 * stored one.
 */
public record SaleCorrected(SaleSnapshot before, SaleSnapshot after) {

  public SaleCorrected {
    Objects.requireNonNull(before, "before");
    Objects.requireNonNull(after, "after");
    SaleRef old = before.sale();
    SaleRef corrected = after.sale();
    if (old.saleId() != corrected.saleId() || corrected.revision() != old.revision() + 1) {
      throw new IllegalArgumentException("A correction is the next revision of the same sale");
    }
    if (!old.time().equals(corrected.time())) {
      throw new IllegalArgumentException("A correction keeps the time of the sale");
    }
  }
}
