package pl.breakpoint.foundation.contracts;

import java.util.Objects;
import pl.breakpoint.foundation.values.Money;

public record AppliedDiscount(String code, Money amount) {

  public AppliedDiscount {
    Objects.requireNonNull(code, "code");
    Objects.requireNonNull(amount, "amount");
  }
}
