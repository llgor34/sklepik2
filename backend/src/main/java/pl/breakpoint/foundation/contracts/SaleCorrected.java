package pl.breakpoint.foundation.contracts;

import java.util.Objects;

/**
 * A saved sale was changed. Delivery is as for {@link SaleCompleted}; a receiver that has already
 * seen this or a later revision of the sale ignores the event.
 */
public record SaleCorrected(SaleSnapshot before, SaleSnapshot after) {

  public SaleCorrected {
    Objects.requireNonNull(before, "before");
    Objects.requireNonNull(after, "after");
    if (before.sale().saleId() != after.sale().saleId()
        || after.sale().revision() <= before.sale().revision()) {
      throw new IllegalArgumentException("A correction is a later revision of the same sale");
    }
  }
}
