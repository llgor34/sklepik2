package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Objects;
import pl.breakpoint.foundation.values.Quantity;

/**
 * {@code stockLeft} is what is in stock before this sale: of a product in its unit, of an article
 * in whole pieces; it may be negative. {@code portions} are what the whole quantity uses, one entry
 * per product, so that stock can be taken off without reading the recipe again.
 */
public record StockUse(Quantity stockLeft, List<ProductPortion> portions) {

  public StockUse {
    Objects.requireNonNull(stockLeft, "stockLeft");
    portions = List.copyOf(portions);
  }
}
