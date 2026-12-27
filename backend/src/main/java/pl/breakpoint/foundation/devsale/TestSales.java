package pl.breakpoint.foundation.devsale;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.ChosenOption;
import pl.breakpoint.foundation.contracts.PricedItem;
import pl.breakpoint.foundation.contracts.SaleBreaks;
import pl.breakpoint.foundation.contracts.SaleCompleted;
import pl.breakpoint.foundation.contracts.SaleCorrected;
import pl.breakpoint.foundation.contracts.SaleLine;
import pl.breakpoint.foundation.contracts.SaleParties;
import pl.breakpoint.foundation.contracts.SalePayment;
import pl.breakpoint.foundation.contracts.SaleRef;
import pl.breakpoint.foundation.contracts.SaleSnapshot;
import pl.breakpoint.foundation.standins.SampleCatalog;
import pl.breakpoint.foundation.standins.SamplePricing;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.PaymentMethod;

/** Sample sales of sample items. A correction changes the latest one, if there is one. */
@Service
@Profile("dev & !prod")
class TestSales {

  private static final long SELLER = 1;

  private final ApplicationEventPublisher events;
  private final Clock clock;
  // Starts from the time, so that ids stay new after a restart.
  private final AtomicLong ids;
  private SaleSnapshot latest;

  TestSales(ApplicationEventPublisher events, Clock clock) {
    this.events = events;
    this.clock = clock;
    this.ids = new AtomicLong(clock.millis());
  }

  @Transactional
  public synchronized SaleRef complete() {
    latest = sale(new SaleRef(ids.incrementAndGet(), 1, clock.instant()), 2);
    events.publishEvent(new SaleCompleted(latest));
    return latest.sale();
  }

  @Transactional
  public synchronized SaleRef correct() {
    Instant now = clock.instant();
    SaleSnapshot before =
        latest != null ? latest : sale(new SaleRef(ids.incrementAndGet(), 1, now), 2);
    SaleRef ref = before.sale();
    latest = sale(new SaleRef(ref.saleId(), ref.revision() + 1, ref.time()), 1);
    events.publishEvent(new SaleCorrected(before, latest));
    return latest.sale();
  }

  private static SaleSnapshot sale(SaleRef ref, int hotDogs) {
    PricedItem priced =
        SamplePricing.article(
            SampleCatalog.HOT_DOG, new ChosenItem(1, hotDogs, List.of(new ChosenOption(1, 1))));
    Money paid = priced.pricing().listPrice();
    return new SaleSnapshot(
        ref,
        new SaleParties(SELLER, null),
        new SalePayment(PaymentMethod.CASH, paid, null),
        new SaleBreaks(null, null),
        List.of(SaleLine.of(priced, paid)));
  }
}
