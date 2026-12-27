package pl.breakpoint.foundation.events;

import java.time.Clock;
import java.time.Duration;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.modulith.events.FailedEventPublications;
import org.springframework.modulith.events.ResubmissionOptions;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import pl.breakpoint.foundation.web.SafeStackTrace;

/**
 * Sends unfinished events again, after a start and every minute. Only failed ones are ever sent, so
 * that a slow or hung receiver is never started a second time. One running backend is assumed: what
 * is unfinished at its start was left behind by the previous run.
 */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
class EventResender implements SmartInitializingSingleton {

  private static final Logger LOG = LoggerFactory.getLogger(EventResender.class);
  private static final Duration MIN_AGE = Duration.ofMinutes(1);
  private static final Duration LOST_AFTER = Duration.ofMinutes(2);
  // The oldest come first; a small batch of hopeless ones would hold back all later events.
  private static final int BATCH = 1000;

  private final FailedEventPublications failed;
  private final StoredEvents stored;
  private final Clock clock;
  private final ThreadPoolTaskExecutor receivers;

  EventResender(
      FailedEventPublications failed,
      StoredEvents stored,
      Clock clock,
      @Qualifier("applicationTaskExecutor") ThreadPoolTaskExecutor receivers) {
    this.failed = failed;
    this.stored = stored;
    this.clock = clock;
    this.receivers = receivers;
  }

  // Before requests are served, so that no event of this run can be taken for a left-behind one.
  @Override
  public void afterSingletonsInstantiated() {
    safely(() -> {
      stored.failUnfinished();
      stored.setAsideUnreadable();
    });
  }

  @EventListener(ApplicationReadyEvent.class)
  void resendAtStart() {
    safely(() -> resubmit(Duration.ZERO));
  }

  @Scheduled(fixedDelay = 1, initialDelay = 1, timeUnit = TimeUnit.MINUTES)
  void resend() {
    safely(() -> {
      // A failure that could not be recorded, for example while the database was down.
      if (isIdle()) {
        stored.failUnfinishedOlderThan(clock.instant().minus(LOST_AFTER));
      }
      stored.setAsideUnreadable();
      resubmit(MIN_AGE);
    });
  }

  private boolean isIdle() {
    return receivers.getActiveCount() == 0
        && receivers.getThreadPoolExecutor().getQueue().isEmpty();
  }

  private void resubmit(Duration minAge) {
    failed.resubmit(ResubmissionOptions.defaults().withMinAge(minAge).withBatchSize(BATCH));
  }

  // Never fails the start; and Spring's own logs would print messages, which quote stored data.
  private static void safely(Runnable work) {
    try {
      work.run();
    } catch (RuntimeException ex) {
      LOG.error("Events could not be sent again{}", SafeStackTrace.of(ex));
    }
  }
}
