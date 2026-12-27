package pl.breakpoint.foundation.contracts;

import java.util.Objects;

/** Whether a discount code can be used at a time, and if so what it gives. */
public sealed interface DiscountCheck {

  enum Reason {
    UNKNOWN_CODE,
    NOT_YET_VALID,
    EXPIRED
  }

  /** {@code scope} is the kind of item the code applies to. */
  record Valid(String code, DiscountValue value, ItemKind scope) implements DiscountCheck {
    public Valid {
      Objects.requireNonNull(code, "code");
      Objects.requireNonNull(value, "value");
      Objects.requireNonNull(scope, "scope");
    }
  }

  record Invalid(Reason reason) implements DiscountCheck {
    public Invalid {
      Objects.requireNonNull(reason, "reason");
    }
  }
}
