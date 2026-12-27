package pl.breakpoint.foundation.contracts;

import java.util.Objects;
import pl.breakpoint.foundation.values.Money;

/** What a discount code takes off. */
public sealed interface DiscountValue {

  record Percentage(int percent) implements DiscountValue {
    public Percentage {
      if (percent < 1 || percent > 100) {
        throw new IllegalArgumentException("percent must be from 1 to 100");
      }
    }
  }

  /** Applies once per sale. */
  record FixedAmount(Money amount) implements DiscountValue {
    public FixedAmount {
      Objects.requireNonNull(amount, "amount");
      Checks.positive(amount.grosze(), "amount");
    }
  }
}
