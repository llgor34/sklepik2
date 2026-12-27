package pl.breakpoint.foundation.contracts;

import java.time.Instant;

/** Implemented by catalog (A). */
public interface DiscountLookup {

  /** Codes are compared without regard to case. */
  DiscountCheck check(String code, Instant time);
}
