package pl.breakpoint.foundation.contracts;

import java.util.Objects;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Unit;

/** A product as found by its code or name. */
public record ProductInfo(ItemDetails item, String code, Money price, Unit unit) {

  public ProductInfo {
    Objects.requireNonNull(item, "item");
    Objects.requireNonNull(code, "code");
    Objects.requireNonNull(price, "price");
    Objects.requireNonNull(unit, "unit");
  }
}
