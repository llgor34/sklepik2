package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Objects;
import pl.breakpoint.foundation.values.Money;

/**
 * Everything a module needs about a sale, so that it never reads the sales tables. It has at least
 * one line in every revision: a sale is corrected, never cancelled as a whole.
 */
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
    if (lines.isEmpty()) {
      throw new IllegalArgumentException("A sale needs at least one line");
    }
    Money paid = lines.stream().map(line -> line.money().paid()).reduce(Money.ZERO, Money::plus);
    if (!paid.equals(payment.total())) {
      throw new IllegalArgumentException("The total must be what was paid for the lines");
    }
  }

  // Never the content: libraries print events into logs.
  @Override
  public String toString() {
    return "SaleSnapshot[saleId=" + sale.saleId() + ", revision=" + sale.revision() + "]";
  }
}
