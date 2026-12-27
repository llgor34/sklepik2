package pl.breakpoint.foundation.contracts;

import java.util.Objects;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.TaxRate;

/** Amounts of a whole sale line, not of one piece. {@code paid} is zero under a subscription. */
public record LineMoney(Money listPrice, Money paid, TaxRate taxRate, Money estimatedCost) {

  public LineMoney {
    Objects.requireNonNull(listPrice, "listPrice");
    Objects.requireNonNull(paid, "paid");
    if (paid.isNegative()) {
      throw new IllegalArgumentException("paid must not be negative");
    }
    Objects.requireNonNull(taxRate, "taxRate");
    Objects.requireNonNull(estimatedCost, "estimatedCost");
  }
}
