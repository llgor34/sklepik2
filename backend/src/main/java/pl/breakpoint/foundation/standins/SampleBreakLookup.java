package pl.breakpoint.foundation.standins;

import java.time.Instant;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.springframework.context.annotation.Fallback;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import pl.breakpoint.foundation.ShopTime;
import pl.breakpoint.foundation.contracts.BreakLookup;
import pl.breakpoint.foundation.contracts.ShopBreak;

/** The same three breaks every day. */
@Component
@Fallback
@Profile(Profiles.SAMPLE_DATA)
class SampleBreakLookup implements BreakLookup {

  private static final List<ShopBreak> BREAKS =
      List.of(
          new ShopBreak(1, "1. przerwa", LocalTime.of(8, 45), LocalTime.of(8, 55)),
          new ShopBreak(2, "2. przerwa", LocalTime.of(9, 40), LocalTime.of(9, 50)),
          new ShopBreak(3, "3. przerwa", LocalTime.of(10, 35), LocalTime.of(10, 50)));

  @Override
  public List<ShopBreak> today() {
    return BREAKS;
  }

  @Override
  public Optional<ShopBreak> at(Instant time) {
    LocalTime local = LocalTime.ofInstant(time, ShopTime.ZONE);
    return BREAKS.stream().filter(b -> b.contains(local)).findFirst();
  }
}
