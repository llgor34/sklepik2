package pl.breakpoint.foundation.contracts;

import java.time.Instant;
import java.util.Objects;

/** Which sale and which version of it. A correction has the same id and a higher revision. */
public record SaleRef(long saleId, int revision, Instant time) {

  public SaleRef {
    Checks.positive(saleId, "saleId");
    Checks.positive(revision, "revision");
    Objects.requireNonNull(time, "time");
  }
}
