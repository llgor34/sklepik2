package pl.breakpoint.foundation.events;

import java.time.Instant;
import java.time.LocalTime;
import java.util.List;
import java.util.stream.IntStream;
import pl.breakpoint.foundation.contracts.AppliedDiscount;
import pl.breakpoint.foundation.contracts.ItemDetails;
import pl.breakpoint.foundation.contracts.ItemKind;
import pl.breakpoint.foundation.contracts.LineMoney;
import pl.breakpoint.foundation.contracts.ProductPortion;
import pl.breakpoint.foundation.contracts.SaleBreaks;
import pl.breakpoint.foundation.contracts.SaleLine;
import pl.breakpoint.foundation.contracts.SaleParties;
import pl.breakpoint.foundation.contracts.SalePayment;
import pl.breakpoint.foundation.contracts.SaleRef;
import pl.breakpoint.foundation.contracts.SaleSnapshot;
import pl.breakpoint.foundation.contracts.SelectedOption;
import pl.breakpoint.foundation.contracts.ShopBreak;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.PaymentMethod;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.TaxRate;

/** A sale that uses every field, with as many lines as the caller wants. */
final class SampleEvents {

  static final String CATEGORY = "payload-marker-category";

  private SampleEvents() {}

  static SaleSnapshot sale(long id, int revision, int lines) {
    ShopBreak third = new ShopBreak(3, "3. przerwa", LocalTime.of(10, 35), LocalTime.of(10, 50));
    return new SaleSnapshot(
        new SaleRef(id, revision, Instant.parse("2026-01-15T09:40:00.123456789Z")),
        new SaleParties(2, 5L),
        new SalePayment(
            PaymentMethod.BLIK,
            Money.of(9_000_000_000_000_000L),
            new AppliedDiscount("RABAT10", Money.of(70))),
        new SaleBreaks(third, null),
        IntStream.rangeClosed(1, lines).mapToObj(SampleEvents::line).toList());
  }

  private static SaleLine line(int number) {
    return new SaleLine(
        new ItemDetails(ItemKind.ARTICLE, number, "Zapiekanka z żółtym serem", CATEGORY),
        2,
        List.of(new SelectedOption(3, "Podwójny ser", 1), new SelectedOption(5, "Ketchup", 2)),
        new LineMoney(Money.of(2200), Money.of(1980), TaxRate.VAT_8, Money.of(640)),
        List.of(
            new ProductPortion(6, Quantity.of("2")),
            new ProductPortion(7, Quantity.of("180.125")),
            new ProductPortion(3, Quantity.of("40"))));
  }
}
