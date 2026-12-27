package pl.breakpoint.foundation.devsale;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import pl.breakpoint.foundation.contracts.AppliedDiscount;
import pl.breakpoint.foundation.contracts.DiscountCheck;
import pl.breakpoint.foundation.contracts.DiscountLookup;
import pl.breakpoint.foundation.contracts.DiscountValue;
import pl.breakpoint.foundation.contracts.PricedItem;
import pl.breakpoint.foundation.contracts.SaleLine;
import pl.breakpoint.foundation.contracts.SalePayment;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.PaymentMethod;

/** Turns priced items into sale lines, with the sample code if the lookup accepts it. */
@Component
@Profile("dev & !prod")
class TestDiscount {

  private static final String CODE = "RABAT10";

  private final DiscountLookup discounts;
  private final Clock clock;

  TestDiscount(DiscountLookup discounts, Clock clock) {
    this.discounts = discounts;
    this.clock = clock;
  }

  Result apply(List<PricedItem> items) {
    if (discounts.check(CODE, clock.instant()) instanceof DiscountCheck.Valid valid) {
      return discounted(items, valid);
    }
    return new Result(
        items.stream().map(i -> SaleLine.of(i, i.pricing().listPrice())).toList(), null);
  }

  private static Result discounted(List<PricedItem> items, DiscountCheck.Valid valid) {
    List<SaleLine> lines = new ArrayList<>();
    Money taken = Money.ZERO;
    for (PricedItem item : items) {
      Money price = item.pricing().listPrice();
      Money off =
          item.item().kind() == valid.scope() ? off(valid.value(), price, taken) : Money.ZERO;
      taken = taken.plus(off);
      lines.add(SaleLine.of(item, price.minus(off)));
    }
    AppliedDiscount applied =
        taken.equals(Money.ZERO) ? null : new AppliedDiscount(valid.code(), taken);
    return new Result(lines, applied);
  }

  // A fixed amount applies once per sale: what one line cannot take goes to the next.
  private static Money off(DiscountValue value, Money price, Money taken) {
    Money wanted =
        switch (value) {
          case DiscountValue.Percentage percentage -> price.percent(percentage.percent());
          case DiscountValue.FixedAmount fixed -> fixed.amount().minus(taken);
        };
    return wanted.compareTo(price) < 0 ? wanted : price;
  }

  record Result(List<SaleLine> lines, AppliedDiscount discount) {

    SalePayment payment(PaymentMethod method) {
      Money total = lines.stream().map(l -> l.money().paid()).reduce(Money.ZERO, Money::plus);
      return new SalePayment(method, total, discount);
    }
  }
}
