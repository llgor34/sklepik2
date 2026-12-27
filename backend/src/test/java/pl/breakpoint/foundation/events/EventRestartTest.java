package pl.breakpoint.foundation.events;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mariadb.MariaDBContainer;
import pl.breakpoint.BreakPointApplication;
import pl.breakpoint.MariaDbContainer;
import pl.breakpoint.TestSecrets;
import pl.breakpoint.foundation.contracts.SaleCompleted;

@Testcontainers
class EventRestartTest {

  @Container static final MariaDBContainer DATABASE = MariaDbContainer.create();

  @Test
  void shouldSendTheEventAgain_whenTheApplicationRestartsBeforeItWasHandled() {
    SaleCompleted sent = new SaleCompleted(SampleEvents.sale(8, 1, 100));
    Receivers.reset(Receivers.Mode.FAIL);
    try (ConfigurableApplicationContext first = start()) {
      first
          .getBean(TransactionTemplate.class)
          .executeWithoutResult(status -> first.publishEvent(sent));
      await().atMost(Duration.ofSeconds(10)).until(() -> count(first, "status = 'FAILED'") == 1);
    }

    Receivers.mode = Receivers.Mode.WORK;
    try (ConfigurableApplicationContext second = start()) {
      Receivers.Fragile receiver = second.getBean(Receivers.Fragile.class);

      await().atMost(Duration.ofSeconds(10)).until(() -> count(second, "1 = 1") == 0);
      assertThat(receiver.handled()).containsExactly(sent);
    }
  }

  // A stop during a repeated attempt leaves this state, which neither the restart nor the minute
  // resend picks up: only the staleness limit does (application.yml).
  @Test
  void shouldSendTheEventAgain_whenTheApplicationStoppedDuringARepeatedAttempt() {
    SaleCompleted sent = new SaleCompleted(SampleEvents.sale(9, 1, 1));
    Receivers.reset(Receivers.Mode.FAIL);
    try (ConfigurableApplicationContext first = start()) {
      first
          .getBean(TransactionTemplate.class)
          .executeWithoutResult(status -> first.publishEvent(sent));
      await().atMost(Duration.ofSeconds(10)).until(() -> count(first, "status = 'FAILED'") == 1);
      first
          .getBean(JdbcTemplate.class)
          .update(
              "UPDATE event_publication SET status = 'RESUBMITTED',"
                  + " publication_date = publication_date - INTERVAL 1 HOUR,"
                  + " last_resubmission_date = last_resubmission_date - INTERVAL 1 HOUR");
    }

    Receivers.mode = Receivers.Mode.WORK;
    // The limit is left as configured; only the check is made more frequent.
    try (ConfigurableApplicationContext second =
        start("--spring.modulith.events.staleness.check-interval=200ms")) {
      await().atMost(Duration.ofSeconds(10)).until(() -> count(second, "status = 'FAILED'") == 1);
      second.getBean(EventResender.class).resend();

      await().atMost(Duration.ofSeconds(10)).until(() -> count(second, "1 = 1") == 0);
      assertThat(second.getBean(Receivers.Fragile.class).handled()).containsExactly(sent);
    }
  }

  private static long count(ConfigurableApplicationContext context, String where) {
    return context
        .getBean(JdbcTemplate.class)
        .queryForObject("SELECT COUNT(*) FROM event_publication WHERE " + where, Long.class);
  }

  private static ConfigurableApplicationContext start(String... more) {
    List<String> arguments =
        new ArrayList<>(
            List.of(
                "--spring.profiles.active=test",
                "--spring.datasource.url=" + DATABASE.getJdbcUrl(),
                "--spring.datasource.username=" + DATABASE.getUsername(),
                "--spring.datasource.password=" + DATABASE.getPassword(),
                "--BREAKPOINT_JWT_KEY=" + TestSecrets.JWT_KEY,
                "--BREAKPOINT_ADMIN_USERNAME=" + TestSecrets.ADMIN_USERNAME,
                "--BREAKPOINT_ADMIN_PASSWORD=" + TestSecrets.ADMIN_PASSWORD));
    arguments.addAll(List.of(more));
    return new SpringApplicationBuilder(BreakPointApplication.class, Receivers.Fragile.class)
        .properties("server.port=0")
        .run(arguments.toArray(String[]::new));
  }
}
