package pl.breakpoint.foundation.standins;

import pl.breakpoint.foundation.contracts.ProductInfo;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.Unit;

/** {@code cost} is for one piece, or for 100 g or 100 ml. */
record ProductData(ProductInfo info, Money cost, Quantity stock) {

  Money costOf(Quantity quantity) {
    return info.unit() == Unit.PCS
        ? cost.times(quantity)
        : cost.times(quantity.value().movePointLeft(2));
  }
}
