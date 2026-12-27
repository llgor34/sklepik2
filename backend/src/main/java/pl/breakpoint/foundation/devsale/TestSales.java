package pl.breakpoint.foundation.devsale;

import java.time.Clock;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.breakpoint.foundation.contracts.SaleCompleted;
import pl.breakpoint.foundation.contracts.SaleCorrected;
import pl.breakpoint.foundation.contracts.SaleRef;
import pl.breakpoint.foundation.contracts.SaleSnapshot;

/** Publishes sample sales. A correction changes the latest one, if there is one. */
@Service
@Profile("dev & !prod")
class TestSales {

  private final ApplicationEventPublisher events;
  private final TestSaleBuilder builder;
  private final Clock clock;
  // Starts from the time, so that ids stay new after a restart.
  private final AtomicLong ids;
  private SaleSnapshot latest;

  TestSales(ApplicationEventPublisher events, TestSaleBuilder builder, Clock clock) {
    this.events = events;
    this.builder = builder;
    this.clock = clock;
    this.ids = new AtomicLong(clock.millis());
  }

  @Transactional
  public synchronized SaleRef complete() {
    latest = builder.sale(newSale(clock.instant()), 2);
    events.publishEvent(new SaleCompleted(latest));
    return latest.sale();
  }

  @Transactional
  public synchronized SaleRef correct() {
    SaleSnapshot before = latest != null ? latest : builder.sale(newSale(clock.instant()), 2);
    SaleRef ref = before.sale();
    latest = builder.sale(new SaleRef(ref.saleId(), ref.revision() + 1, ref.time()), 1);
    events.publishEvent(new SaleCorrected(before, latest));
    return latest.sale();
  }

  private SaleRef newSale(Instant time) {
    return new SaleRef(ids.incrementAndGet(), 1, time);
  }
}
