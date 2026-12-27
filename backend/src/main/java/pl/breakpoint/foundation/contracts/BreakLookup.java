package pl.breakpoint.foundation.contracts;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Implemented by orders (D). */
public interface BreakLookup {

  /** Today's breaks in shop time, the earliest first. */
  List<ShopBreak> today();

  /** The break that is running at this moment, if any. */
  Optional<ShopBreak> at(Instant time);
}
