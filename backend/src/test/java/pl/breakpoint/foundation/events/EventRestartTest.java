package pl.breakpoint.foundation.events;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.modulith.events.core.EventSerializer;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mariadb.MariaDBContainer;
import pl.breakpoint.BreakPointApplication;
import pl.breakpoint.MariaDbContainer;
import pl.breakpoint.TestSecrets;
import pl.breakpoint.foundation.contracts.SaleCompleted;

@Testcontainers
@ExtendWith(OutputCaptureExtension.class)
class EventRestartTest {

  @Container static final MariaDBContainer DATABASE = MariaDbContainer.create();

  @Test
  void shouldSendTheEventAgain_whenTheApplicationRestartsBeforeItWasHandled() {
    SaleCompleted sent = new SaleCompleted(SampleEvents.sale(8, 1, 100));
    Receivers.reset(Receivers.Mode.FAIL);
    try (ConfigurableApplicationContext first = start()) {
      publishAndAwaitFailure(first, sent);
    }

    assertDeliveredAfterRestart(sent);
  }

  // What a crash can leave behind; "NULL" is a row without a status.
  @ParameterizedTest
  @ValueSource(strings = {"'PUBLISHED'", "'PROCESSING'", "'RESUBMITTED'", "NULL"})
  void shouldSendTheEventAgain_whenACrashLeftItUnfinished(String status) {
    SaleCompleted sent = new SaleCompleted(SampleEvents.sale(9, 1, 1));
    Receivers.reset(Receivers.Mode.FAIL);
    try (ConfigurableApplicationContext first = start()) {
      publishAndAwaitFailure(first, sent);
      first.getBean(JdbcTemplate.class).update("UPDATE event_publication SET status = " + status);
    }

    assertDeliveredAfterRestart(sent);
  }

  @Test
  void shouldStartAndSendTheRest_whenStoredEventsCannotBeRead(CapturedOutput output) {
    SaleCompleted sent = new SaleCompleted(SampleEvents.sale(10, 1, 1));
    Receivers.reset(Receivers.Mode.FAIL);
    String[] broken;
    // Closing with such rows stored must not put their content into the log either.
    try (ConfigurableApplicationContext first = start()) {
      publishAndAwaitFailure(first, sent);
      broken =
          BrokenRows.insert(
              first.getBean(JdbcTemplate.class), first.getBean(EventSerializer.class));
    }

    assertDeliveredAfterRestart(sent);
    assertThat(output)
        .contains(broken[0], broken[1])
        .doesNotContain(BrokenRows.GONE_CLASS, BrokenRows.GONE_CONSTANT);
  }

  private static void publishAndAwaitFailure(
      ConfigurableApplicationContext context, SaleCompleted event) {
    context
        .getBean(TransactionTemplate.class)
        .executeWithoutResult(status -> context.publishEvent(event));
    await().atMost(Duration.ofSeconds(10)).until(() -> count(context, "status = 'FAILED'") == 1);
  }

  private static void assertDeliveredAfterRestart(SaleCompleted sent) {
    Receivers.mode = Receivers.Mode.WORK;
    try (ConfigurableApplicationContext second = start()) {
      Receivers.Fragile receiver = second.getBean(Receivers.Fragile.class);

      await().atMost(Duration.ofSeconds(10)).until(() -> count(second, "1 = 1") == 0);
      assertThat(receiver.handled()).containsExactly(sent);
    }
  }

  private static long count(ConfigurableApplicationContext context, String where) {
    return context
        .getBean(JdbcTemplate.class)
        .queryForObject("SELECT COUNT(*) FROM event_publication WHERE " + where, Long.class);
  }

  private static ConfigurableApplicationContext start() {
    return new SpringApplicationBuilder(BreakPointApplication.class, Receivers.Fragile.class)
        .properties("server.port=0")
        .run(
            "--spring.profiles.active=test",
            "--spring.datasource.url=" + DATABASE.getJdbcUrl(),
            "--spring.datasource.username=" + DATABASE.getUsername(),
            "--spring.datasource.password=" + DATABASE.getPassword(),
            "--BREAKPOINT_JWT_KEY=" + TestSecrets.JWT_KEY,
            "--BREAKPOINT_ADMIN_USERNAME=" + TestSecrets.ADMIN_USERNAME,
            "--BREAKPOINT_ADMIN_PASSWORD=" + TestSecrets.ADMIN_PASSWORD);
  }
}
