package pl.breakpoint.foundation.contracts;

import java.util.Objects;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.PaymentMethod;

/**
 * {@code total} is what was paid: the sum of the lines' {@code paid}. {@code discount} is null
 * without a code.
 */
public record SalePayment(PaymentMethod method, Money total, AppliedDiscount discount) {

  public SalePayment {
    Objects.requireNonNull(method, "method");
    Objects.requireNonNull(total, "total");
  }
}
