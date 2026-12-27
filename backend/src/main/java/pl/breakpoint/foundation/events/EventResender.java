package pl.breakpoint.foundation.events;

import java.time.Duration;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Configuration;
import org.springframework.modulith.events.FailedEventPublications;
import org.springframework.modulith.events.ResubmissionOptions;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import pl.breakpoint.foundation.web.SafeStackTrace;

/**
 * Sends failed events again every minute. A receiver that is still running is left alone. What a
 * crash or a stop left unfinished is sent again at the next start (application.yml).
 */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
class EventResender {

  private static final Logger LOG = LoggerFactory.getLogger(EventResender.class);
  private static final Duration MIN_AGE = Duration.ofMinutes(1);
  // The oldest come first; a small batch of hopeless ones would hold back all later events.
  private static final int BATCH = 1000;

  private final FailedEventPublications failed;

  EventResender(FailedEventPublications failed) {
    this.failed = failed;
  }

  @Scheduled(fixedDelay = 1, initialDelay = 1, timeUnit = TimeUnit.MINUTES)
  void resend() {
    try {
      failed.resubmit(ResubmissionOptions.defaults().withMinAge(MIN_AGE).withBatchSize(BATCH));
    } catch (RuntimeException ex) {
      // Spring's own scheduler log would print the message, which may quote stored data.
      LOG.error("Events could not be sent again{}", SafeStackTrace.of(ex));
    }
  }
}
