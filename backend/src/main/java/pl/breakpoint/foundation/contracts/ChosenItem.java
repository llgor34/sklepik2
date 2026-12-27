package pl.breakpoint.foundation.contracts;

import com.fasterxml.jackson.annotation.JsonCreator;
import java.math.BigDecimal;
import java.util.List;

/**
 * What the customer wants: an item, how many whole pieces of it and its options (none for a
 * product).
 */
public record ChosenItem(long itemId, int quantity, List<ChosenOption> options) {

  public ChosenItem {
    Checks.positive(itemId, "itemId");
    if (quantity < 1) {
      throw new InvalidQuantityException();
    }
    options = List.copyOf(options);
  }

  /**
   * For a quantity that is not yet known to be whole, such as one from a request. Also used to read
   * JSON, which would otherwise silently cut 1.5 down to 1.
   *
   * @throws InvalidQuantityException unless it is a whole number of pieces from 1
   */
  @JsonCreator
  public static ChosenItem of(long itemId, BigDecimal quantity, List<ChosenOption> options) {
    try {
      return new ChosenItem(itemId, quantity.intValueExact(), options);
    } catch (ArithmeticException notWhole) {
      throw new InvalidQuantityException();
    }
  }
}
