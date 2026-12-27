package pl.breakpoint.foundation.settings;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mariadb.MariaDBContainer;
import pl.breakpoint.MariaDbContainer;
import pl.breakpoint.TestSecrets;
import pl.breakpoint.foundation.contracts.Settings;
import pl.breakpoint.foundation.values.Quantity;

@SpringBootTest
@ActiveProfiles("test")
@Testcontainers
// Closed with its database still up; a cached context would wait for it when the JVM ends.
@DirtiesContext
class SettingsTest {

  @Container @ServiceConnection static final MariaDBContainer DATABASE = MariaDbContainer.create();

  @Autowired private Settings settings;
  @Autowired private JdbcTemplate jdbc;

  @DynamicPropertySource
  static void secrets(DynamicPropertyRegistry registry) {
    TestSecrets.register(registry);
  }

  @BeforeEach
  void empty() {
    jdbc.update("DELETE FROM setting");
  }

  @Test
  void shouldGiveTheDefault_whenNothingIsStored() {
    assertThat(settings.lowStockLimit()).isEqualTo(Quantity.of(10));
  }

  @Test
  void shouldKeepOneRow_whenTheLimitIsChangedTwice() {
    settings.changeLowStockLimit(Quantity.of("2.5"));
    settings.changeLowStockLimit(Quantity.ZERO);

    assertThat(settings.lowStockLimit()).isEqualTo(Quantity.ZERO);
    assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM setting", Long.class)).isEqualTo(1);
  }

  @Test
  void shouldRefuseIt_whenTheLimitIsNegative() {
    assertThatThrownBy(() -> settings.changeLowStockLimit(Quantity.of("-0.001")))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(settings.lowStockLimit()).isEqualTo(Quantity.of(10));
  }
}
