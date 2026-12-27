package pl.breakpoint.foundation.contracts;

import java.util.Objects;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.TaxRate;

/**
 * Prices of a priced item: {@code unitPrice} is for one piece with its options; {@code listPrice}
 * and {@code estimatedCost} are for the whole quantity.
 */
public record Pricing(Money unitPrice, Money listPrice, TaxRate taxRate, Money estimatedCost) {

  public Pricing {
    Objects.requireNonNull(unitPrice, "unitPrice");
    Objects.requireNonNull(listPrice, "listPrice");
    Objects.requireNonNull(taxRate, "taxRate");
    Objects.requireNonNull(estimatedCost, "estimatedCost");
  }
}
