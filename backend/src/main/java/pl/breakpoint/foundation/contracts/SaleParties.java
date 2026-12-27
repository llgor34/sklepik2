package pl.breakpoint.foundation.contracts;

/** Ids only, never names: events are stored. {@code customerId} is null without a customer. */
public record SaleParties(long sellerId, Long customerId) {

  public SaleParties {
    Checks.positive(sellerId, "sellerId");
    if (customerId != null) {
      Checks.positive(customerId, "customerId");
    }
  }
}
