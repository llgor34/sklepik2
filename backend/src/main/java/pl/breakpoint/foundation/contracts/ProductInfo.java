package pl.breakpoint.foundation.contracts;

import java.util.Objects;
import java.util.Optional;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Unit;

/**
 * A product as found by its id, code or name. Only products counted in pieces are sold directly and
 * have a selling price; those in grams or millilitres are ingredients only, and their cost is given
 * per 100 g or 100 ml.
 */
public record ProductInfo(ItemDetails item, String code, Optional<Money> price, Unit unit) {

  public ProductInfo {
    Objects.requireNonNull(item, "item");
    Objects.requireNonNull(code, "code");
    Objects.requireNonNull(price, "price");
    Objects.requireNonNull(unit, "unit");
    if (price.isPresent() != (unit == Unit.PCS)) {
      throw new IllegalArgumentException("A product has a price exactly when counted in pieces");
    }
  }
}
