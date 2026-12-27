package pl.breakpoint.foundation.contracts;

import pl.breakpoint.foundation.values.Quantity;

/** Values the shop can change. Every value has a default while nothing is stored. */
public interface Settings {

  /** Stock at or below this is low, unless the item sets its own limit. */
  Quantity lowStockLimit();

  /**
   * @throws IllegalArgumentException for a negative limit
   */
  void changeLowStockLimit(Quantity limit);
}
