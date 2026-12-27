package pl.breakpoint.foundation.contracts;

import java.util.List;

/** What the customer wants: an item, how many of it and its options (none for a product). */
public record ChosenItem(long itemId, int quantity, List<ChosenOption> options) {

  public ChosenItem {
    Checks.positive(itemId, "itemId");
    Checks.positive(quantity, "quantity");
    options = List.copyOf(options);
  }
}
