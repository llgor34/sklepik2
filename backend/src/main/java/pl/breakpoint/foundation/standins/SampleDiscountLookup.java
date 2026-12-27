package pl.breakpoint.foundation.standins;

import java.time.Instant;
import org.springframework.context.annotation.Fallback;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import pl.breakpoint.foundation.contracts.DiscountCheck;
import pl.breakpoint.foundation.contracts.DiscountLookup;
import pl.breakpoint.foundation.contracts.DiscountValue;
import pl.breakpoint.foundation.contracts.ItemKind;

/** {@code RABAT10}: 10 % on articles, always. {@code LATO2025}: ended with August 2025. */
@Component
@Fallback
@Profile(Profiles.SAMPLE_DATA)
class SampleDiscountLookup implements DiscountLookup {

  private static final String VALID = "RABAT10";
  private static final String EXPIRING = "LATO2025";
  // Midnight in Warsaw after 31 August.
  private static final Instant EXPIRY = Instant.parse("2025-08-31T22:00:00Z");

  @Override
  public DiscountCheck check(String code, Instant time) {
    if (VALID.equalsIgnoreCase(code)) {
      return new DiscountCheck.Valid(VALID, new DiscountValue.Percentage(10), ItemKind.ARTICLE);
    }
    if (!EXPIRING.equalsIgnoreCase(code)) {
      return new DiscountCheck.Invalid(DiscountCheck.Reason.UNKNOWN_CODE);
    }
    if (time.isBefore(EXPIRY)) {
      return new DiscountCheck.Valid(EXPIRING, new DiscountValue.Percentage(5), ItemKind.ARTICLE);
    }
    return new DiscountCheck.Invalid(DiscountCheck.Reason.EXPIRED);
  }
}
