package pl.breakpoint.foundation.events;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.modulith.events.core.EventSerializer;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mariadb.MariaDBContainer;
import pl.breakpoint.MariaDbContainer;
import pl.breakpoint.TestSecrets;
import pl.breakpoint.foundation.auth.MutableClock;
import pl.breakpoint.foundation.contracts.SaleCompleted;
import pl.breakpoint.foundation.contracts.SaleCorrected;

@SpringBootTest
@ActiveProfiles("test")
@Testcontainers
// Closed with its database still up; a cached context would wait for it when the JVM ends.
@DirtiesContext
@ExtendWith(OutputCaptureExtension.class)
@Import({Receivers.Healthy.class, Receivers.Fragile.class, EventDeliveryTest.TestTime.class})
class EventDeliveryTest {

  private static final Instant START = Instant.parse("2026-01-15T08:00:00Z");
  private static final Duration OVER_A_MINUTE = Duration.ofSeconds(61);

  @Container @ServiceConnection static final MariaDBContainer DATABASE = MariaDbContainer.create();

  @Autowired private ApplicationEventPublisher events;
  @Autowired private TransactionTemplate transaction;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private MutableClock clock;
  @Autowired private EventResender resender;
  @Autowired private Receivers.Healthy healthy;
  @Autowired private Receivers.Fragile fragile;
  @Autowired private ScheduledTaskHolder scheduled;
  @Autowired private EventSerializer serializer;

  @Autowired
  @Qualifier("applicationTaskExecutor")
  private ThreadPoolTaskExecutor executor;

  @DynamicPropertySource
  static void secrets(DynamicPropertyRegistry registry) {
    TestSecrets.register(registry);
  }

  @BeforeEach
  void reset() {
    clock.set(START);
    Receivers.reset(Receivers.Mode.WORK);
    awaitIdle();
    jdbc.update("DELETE FROM event_publication");
    jdbc.update("DELETE FROM event_publication_unreadable");
    healthy.received().clear();
    fragile.attempts().clear();
    fragile.handled().clear();
  }

  @AfterEach
  void releaseHangingReceivers() {
    Receivers.release.countDown();
  }

  @Test
  void shouldSendNothing_whenTheSaleTransactionRollsBack() {
    transaction.executeWithoutResult(status -> {
      events.publishEvent(new SaleCompleted(SampleEvents.sale(1, 1, 1)));
      status.setRollbackOnly();
    });
    publish(new SaleCompleted(SampleEvents.sale(2, 1, 1)));

    await().atMost(Duration.ofSeconds(10)).until(() -> unfinished() == 0);

    assertThat(healthy.received()).extracting(e -> e.sale().sale().saleId()).containsExactly(2L);
    assertThat(fragile.attempts()).hasSize(1);
  }

  @Test
  void shouldBlockNeitherTheSaleNorOtherReceivers_whenOneReceiverFails(CapturedOutput output) {
    Receivers.mode = Receivers.Mode.FAIL;

    publish(new SaleCompleted(SampleEvents.sale(3, 1, 1)));

    awaitOneFailed();
    await().atMost(Duration.ofSeconds(10)).until(() -> healthy.received().size() == 1);
    await().atMost(Duration.ofSeconds(10)).until(() -> unfinished() == 1);
    await()
        .atMost(Duration.ofSeconds(10))
        .untilAsserted(() -> assertThat(output).contains("Background work failed"));
    assertThat(output)
        .contains(IllegalStateException.class.getName())
        .doesNotContain(Receivers.PERSONAL_DATA, SampleEvents.CATEGORY, "RABAT10");
  }

  @Test
  void shouldSendTheSameEventAgain_whenItFailedAndIsAMinuteOld(CapturedOutput output) {
    Receivers.mode = Receivers.Mode.FAIL;
    SaleCompleted sent = new SaleCompleted(SampleEvents.sale(4, 1, 100));
    publish(sent);
    awaitOneFailed();

    resender.resend();
    assertThat(column("completion_attempts")).isEqualTo("1");

    Receivers.mode = Receivers.Mode.WORK;
    clock.set(START.plus(OVER_A_MINUTE));
    resender.resend();

    await().atMost(Duration.ofSeconds(10)).until(() -> unfinished() == 0);
    assertThat(fragile.handled()).containsExactly(sent);
    assertThat(healthy.received()).hasSize(1);
    assertThat(output).doesNotContain(Receivers.PERSONAL_DATA, SampleEvents.CATEGORY);
  }

  @Test
  void shouldKeepBothSnapshotsExactly_whenACorrectionIsSentAgain() {
    Receivers.mode = Receivers.Mode.FAIL;
    SaleCorrected sent =
        new SaleCorrected(SampleEvents.sale(5, 1, 100), SampleEvents.sale(5, 2, 100));
    publish(sent);
    awaitOneFailed();

    Receivers.mode = Receivers.Mode.WORK;
    clock.set(START.plus(OVER_A_MINUTE));
    resender.resend();

    await().atMost(Duration.ofSeconds(10)).until(() -> fragile.handled().size() == 1);
    assertThat(fragile.handled()).containsExactly(sent);
  }

  @Test
  void shouldKeepTryingEveryMinute_whenTheRepeatedAttemptFailsToo() {
    Receivers.mode = Receivers.Mode.FAIL;
    SaleCompleted sent = new SaleCompleted(SampleEvents.sale(9, 1, 2));
    publish(sent);
    awaitOneFailed();

    clock.set(START.plus(OVER_A_MINUTE));
    resender.resend();
    await().atMost(Duration.ofSeconds(10)).until(() -> fragile.attempts().size() == 2);
    awaitOneFailed();

    Receivers.mode = Receivers.Mode.WORK;
    resender.resend();
    await().atMost(Duration.ofSeconds(10)).until(() -> unfinished() == 0);
    assertThat(fragile.handled()).containsExactly(sent);
  }

  @Test
  void shouldSetAsideWhatCannotBeReadAndSendTheRest_whenTheRoundRuns(CapturedOutput output) {
    Receivers.mode = Receivers.Mode.FAIL;
    SaleCompleted healthyOne = new SaleCompleted(SampleEvents.sale(10, 1, 1));
    publish(healthyOne);
    awaitOneFailed();
    String[] broken = BrokenRows.insert(jdbc, serializer);

    Receivers.mode = Receivers.Mode.WORK;
    clock.set(START.plus(OVER_A_MINUTE));
    resender.resend();

    await().atMost(Duration.ofSeconds(10)).until(() -> unfinished() == 0);
    assertThat(fragile.handled()).containsExactly(healthyOne);
    assertThat(setAside()).containsExactlyInAnyOrder(broken);
    assertThat(output)
        .contains(broken[0], broken[1])
        .doesNotContain(BrokenRows.GONE_CLASS, BrokenRows.GONE_CONSTANT);
  }

  @Test
  void shouldStillFinishIt_whenAnEventWasStoredInAnOlderShape() {
    Receivers.mode = Receivers.Mode.FAIL;
    publish(new SaleCompleted(SampleEvents.sale(13, 1, 1)));
    awaitOneFailed();
    // A field that the record no longer has.
    jdbc.update(
        "UPDATE event_publication SET serialized_event ="
            + " CONCAT('{\"removed\":1,', SUBSTRING(serialized_event, 2))");

    Receivers.mode = Receivers.Mode.WORK;
    clock.set(START.plus(OVER_A_MINUTE));
    resender.resend();

    await().atMost(Duration.ofSeconds(10)).until(() -> unfinished() == 0);
    assertThat(fragile.handled()).hasSize(1);
  }

  @Test
  void shouldNotLetTheQueueGrow_whenReceiversAreSlow() {
    Receivers.mode = Receivers.Mode.FAIL;
    int events = executor.getCorePoolSize() + 4;
    for (int id = 100; id < 100 + events; id++) {
      publish(new SaleCompleted(SampleEvents.sale(id, 1, 1)));
    }
    await().atMost(Duration.ofSeconds(10)).until(() -> countWhere("status = 'FAILED'") == events);
    awaitIdle();
    Receivers.mode = Receivers.Mode.HANG;

    for (int round = 1; round <= 4; round++) {
      clock.set(START.plus(OVER_A_MINUTE.multipliedBy(3L * round)));
      resender.resend();
      await().atMost(Duration.ofSeconds(10)).until(() -> executor.getActiveCount() > 0);
      assertThat(executor.getThreadPoolExecutor().getQueue()).hasSizeLessThanOrEqualTo(events);
      assertThat(countWhere("completion_attempts = 2")).isEqualTo(events);
    }

    Receivers.release.countDown();
    await().atMost(Duration.ofSeconds(10)).until(() -> unfinished() == 0);
    assertThat(fragile.attempts()).hasSize(2 * events);
  }

  @Test
  void shouldKeepOneThread_whenAReceiverHangs() {
    Receivers.mode = Receivers.Mode.HANG;
    publish(new SaleCompleted(SampleEvents.sale(11, 1, 1)));
    await().atMost(Duration.ofSeconds(10)).until(() -> healthy.received().size() == 1);

    for (int round = 1; round <= 5; round++) {
      clock.set(START.plus(Duration.ofMinutes(15L * round)));
      resender.resend();
    }

    await().atMost(Duration.ofSeconds(10)).until(() -> executor.getActiveCount() == 1);
    assertThat(executor.getThreadPoolExecutor().getQueue()).isEmpty();
    assertThat(fragile.attempts()).hasSize(1);
  }

  @Test
  void shouldSendItAgain_whenItsFailureWasNeverRecorded() {
    Receivers.mode = Receivers.Mode.FAIL;
    SaleCompleted sent = new SaleCompleted(SampleEvents.sale(12, 1, 1));
    publish(sent);
    awaitOneFailed();
    awaitIdle();
    // As after a database outage during which the failure could not be written.
    jdbc.update("UPDATE event_publication SET status = 'PROCESSING'");
    Receivers.mode = Receivers.Mode.WORK;

    clock.set(START.plus(Duration.ofSeconds(90)));
    resender.resend();
    assertThat(countWhere("status = 'PROCESSING'")).isEqualTo(1);

    clock.set(START.plus(Duration.ofSeconds(121)));
    resender.resend();
    await().atMost(Duration.ofSeconds(10)).until(() -> unfinished() == 0);
    assertThat(fragile.handled()).containsExactly(sent);
  }

  @Test
  void shouldNotWaitForASaleBeingSaved_whenItLooksForLostEvents() {
    BrokenRows.insertLost(jdbc, serializer, 20);
    transaction.executeWithoutResult(status -> {
      // Written at once, unlike Modulith's own row, which is written with the commit.
      BrokenRows.insertLost(jdbc, serializer, 1);
      assertThat(CompletableFuture.runAsync(resender::resend))
          .succeedsWithin(Duration.ofSeconds(10));
    });
  }

  @Test
  void shouldNotRunItTwice_whenAReceiverIsStillBusyAfterAMinute() {
    Receivers.mode = Receivers.Mode.HANG;
    publish(new SaleCompleted(SampleEvents.sale(6, 1, 1)));
    await().atMost(Duration.ofSeconds(10)).until(() -> fragile.attempts().size() == 1);

    clock.set(START.plus(OVER_A_MINUTE));
    resender.resend();

    // A resubmission would be counted in the row at once, before the receiver is called.
    assertThat(
            jdbc.queryForObject(
                "SELECT MAX(completion_attempts) FROM event_publication", Integer.class))
        .isEqualTo(1);
    Receivers.release.countDown();
    await().atMost(Duration.ofSeconds(10)).until(() -> unfinished() == 0);
    assertThat(fragile.attempts()).hasSize(1);
  }

  @Test
  void shouldDeliverBoth_whenTheSameEventIsPublishedTwice() {
    SaleCompleted event = new SaleCompleted(SampleEvents.sale(7, 1, 1));

    publish(event);
    publish(event);

    await().atMost(Duration.ofSeconds(10)).until(() -> fragile.handled().size() == 2);
    // Telling them apart is up to the receiver: sale id and revision are the same.
    assertThat(fragile.handled()).containsExactly(event, event);
  }

  @Test
  void shouldResendEveryMinute_whenTheApplicationRuns() {
    assertThat(scheduled.getScheduledTasks())
        .anySatisfy(task -> {
          assertThat(task.toString()).contains(EventResender.class.getName() + ".resend");
          assertThat(task.getTask())
              .isInstanceOfSatisfying(
                  org.springframework.scheduling.config.FixedDelayTask.class,
                  delay ->
                      assertThat(delay.getIntervalDuration()).isEqualTo(Duration.ofMinutes(1)));
        });
  }

  private void awaitIdle() {
    await()
        .atMost(Duration.ofSeconds(30))
        .until(() ->
            executor.getActiveCount() == 0
                && executor.getThreadPoolExecutor().getQueue().isEmpty());
  }

  private long countWhere(String condition) {
    return jdbc.queryForObject(
        "SELECT COUNT(*) FROM event_publication WHERE " + condition, Long.class);
  }

  private List<String> setAside() {
    return jdbc.queryForList("SELECT id FROM event_publication_unreadable", String.class);
  }

  private void publish(Object event) {
    transaction.executeWithoutResult(status -> events.publishEvent(event));
  }

  private void awaitOneFailed() {
    await()
        .atMost(Duration.ofSeconds(10))
        .until(() ->
            jdbc.queryForObject(
                    "SELECT COUNT(*) FROM event_publication WHERE status = 'FAILED'", Long.class)
                == 1);
  }

  private long unfinished() {
    return jdbc.queryForObject("SELECT COUNT(*) FROM event_publication", Long.class);
  }

  private String column(String name) {
    return jdbc.queryForObject(
        "SELECT " + name + " FROM event_publication WHERE status = 'FAILED'", String.class);
  }

  @TestConfiguration(proxyBeanMethods = false)
  static class TestTime {

    @Bean
    @Primary
    MutableClock testClock() {
      return new MutableClock(START);
    }
  }
}
