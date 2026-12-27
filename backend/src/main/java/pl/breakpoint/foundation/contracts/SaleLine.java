package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Objects;
import pl.breakpoint.foundation.values.Money;

/**
 * A sale line as it was sold. {@code portions} are for the whole quantity. A partly covered line is
 * split into two lines.
 */
public record SaleLine(
    ItemDetails item,
    int quantity,
    List<SelectedOption> options,
    LineMoney money,
    List<ProductPortion> portions) {

  public SaleLine {
    Objects.requireNonNull(item, "item");
    Checks.positive(quantity, "quantity");
    options = List.copyOf(options);
    Objects.requireNonNull(money, "money");
    portions = List.copyOf(portions);
  }

  /** The line for a priced item that the customer paid this much for. */
  public static SaleLine of(PricedItem priced, Money paid) {
    Pricing pricing = priced.pricing();
    return new SaleLine(
        priced.item(),
        priced.quantity(),
        priced.options(),
        new LineMoney(pricing.listPrice(), paid, pricing.taxRate(), pricing.estimatedCost()),
        priced.stock().portions());
  }
}
