package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Objects;

/** A chosen item as the backend prices it. */
public record PricedItem(
    ItemDetails item, int quantity, List<SelectedOption> options, Pricing pricing, StockUse stock) {

  public PricedItem {
    Objects.requireNonNull(item, "item");
    Checks.positive(quantity, "quantity");
    options = List.copyOf(options);
    Objects.requireNonNull(pricing, "pricing");
    Objects.requireNonNull(stock, "stock");
  }
}
