package pl.breakpoint.foundation.values;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * An amount in whole grosze, never a fraction; negative for a price reduction. A result that does
 * not fit is an {@link ArithmeticException}. In JSON it is a whole number.
 */
public record Money(@JsonValue long grosze) implements Comparable<Money> {

  public static final Money ZERO = new Money(0);

  private static final int MAX_DIGITS = 19;

  public static Money of(long grosze) {
    return new Money(grosze);
  }

  // Jackson would silently cut 12.5 down to 12; this refuses it.
  @JsonCreator
  static Money fromJson(BigDecimal grosze) {
    return new Money(grosze.longValueExact());
  }

  public Money plus(Money other) {
    return new Money(Math.addExact(grosze, other.grosze));
  }

  public Money minus(Money other) {
    return new Money(Math.subtractExact(grosze, other.grosze));
  }

  public Money times(int count) {
    return new Money(Math.multiplyExact(grosze, (long) count));
  }

  /** The only place that rounds money: halves go up (away from zero). */
  public Money times(BigDecimal factor) {
    // Digits before the point. Checked first: rounding expands the exponent, however large.
    long magnitude = (long) factor.precision() - factor.scale();
    if (magnitude > MAX_DIGITS) {
      throw new ArithmeticException("Money does not fit");
    }
    // Below this even the largest amount rounds to nothing.
    if (magnitude < -MAX_DIGITS - 1) {
      return ZERO;
    }
    return new Money(
        BigDecimal.valueOf(grosze)
            .multiply(factor)
            .setScale(0, RoundingMode.HALF_UP)
            .longValueExact());
  }

  public Money times(Quantity quantity) {
    return times(quantity.value());
  }

  public Money percent(int percent) {
    return times(BigDecimal.valueOf(percent).movePointLeft(2));
  }

  public boolean isNegative() {
    return grosze < 0;
  }

  @Override
  public int compareTo(Money other) {
    return Long.compare(grosze, other.grosze);
  }
}
