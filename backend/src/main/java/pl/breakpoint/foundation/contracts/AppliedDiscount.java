package pl.breakpoint.foundation.contracts;

import java.util.Objects;
import pl.breakpoint.foundation.values.Money;

/**
 * {@code amount} is only what the code took off, already contained in the lines' {@code paid}. A
 * discount is spread over the lines so that no grosz is lost.
 */
public record AppliedDiscount(String code, Money amount) {

  public AppliedDiscount {
    Objects.requireNonNull(code, "code");
    Objects.requireNonNull(amount, "amount");
  }
}
