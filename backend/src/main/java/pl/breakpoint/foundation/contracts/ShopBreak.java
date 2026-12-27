package pl.breakpoint.foundation.contracts;

import java.time.LocalTime;
import java.util.Objects;

/** A break in shop time. It includes its start and excludes its end. */
public record ShopBreak(long id, String name, LocalTime start, LocalTime end) {

  public ShopBreak {
    Checks.positive(id, "id");
    Objects.requireNonNull(name, "name");
    if (!start.isBefore(end)) {
      throw new IllegalArgumentException("A break must end after it starts");
    }
  }

  public boolean contains(LocalTime time) {
    return !time.isBefore(start) && time.isBefore(end);
  }
}
