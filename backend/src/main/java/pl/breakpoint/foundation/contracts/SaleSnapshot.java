package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Objects;

/** Everything a module needs about a sale, so that it never reads the sales tables. */
public record SaleSnapshot(
    SaleRef sale,
    SaleParties parties,
    SalePayment payment,
    SaleBreaks breaks,
    List<SaleLine> lines) {

  public SaleSnapshot {
    Objects.requireNonNull(sale, "sale");
    Objects.requireNonNull(parties, "parties");
    Objects.requireNonNull(payment, "payment");
    Objects.requireNonNull(breaks, "breaks");
    lines = List.copyOf(lines);
  }

  // Never the content: libraries print events into logs.
  @Override
  public String toString() {
    return "SaleSnapshot[saleId=" + sale.saleId() + ", revision=" + sale.revision() + "]";
  }
}
