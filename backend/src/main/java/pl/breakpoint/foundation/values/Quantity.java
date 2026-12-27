package pl.breakpoint.foundation.values;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Objects;

/**
 * A decimal amount of a product with three decimal places; negative when stock is below zero. More
 * places or more than twelve digits before the point are refused. In JSON it is a decimal number.
 */
public record Quantity(@JsonValue BigDecimal value) implements Comparable<Quantity> {

  private static final int SCALE = 3;
  private static final int MAX_INTEGER_DIGITS = 12;

  public static final Quantity ZERO = of("0");

  public Quantity {
    Objects.requireNonNull(value, "value");
    // Checked first: rescaling a huge exponent would take all the memory.
    if (value.precision() - (long) value.scale() > MAX_INTEGER_DIGITS) {
      throw new IllegalArgumentException("Quantity is too large");
    }
    if (value.stripTrailingZeros().scale() > SCALE) {
      throw new IllegalArgumentException("Quantity has at most 3 decimal places");
    }
    value = value.setScale(SCALE, RoundingMode.UNNECESSARY);
  }

  @JsonCreator
  public static Quantity of(BigDecimal value) {
    return new Quantity(value);
  }

  public static Quantity of(String value) {
    return new Quantity(new BigDecimal(value));
  }

  public static Quantity of(long value) {
    return new Quantity(BigDecimal.valueOf(value));
  }

  public Quantity plus(Quantity other) {
    return new Quantity(value.add(other.value));
  }

  public Quantity minus(Quantity other) {
    return new Quantity(value.subtract(other.value));
  }

  public Quantity times(int count) {
    return new Quantity(value.multiply(BigDecimal.valueOf(count)));
  }

  public boolean isPositive() {
    return value.signum() > 0;
  }

  @Override
  public int compareTo(Quantity other) {
    return value.compareTo(other.value);
  }
}
