package pl.breakpoint;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.persistence.EntityManagerFactory;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mariadb.MariaDBContainer;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers
// Closed with its database still up; a cached context would wait for it when the JVM ends.
@DirtiesContext
class ApplicationStartTest {

  private static final String COLLATION = "utf8mb4_uca1400_polish_as_ci";

  @Container @ServiceConnection static final MariaDBContainer DATABASE = MariaDbContainer.create();

  @Autowired private MockMvc mvc;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private Flyway flyway;
  @Autowired private EntityManagerFactory entityManagerFactory;

  @DynamicPropertySource
  static void secrets(DynamicPropertyRegistry registry) {
    TestSecrets.register(registry);
  }

  @Test
  void shouldApplyTheMigrations_whenApplicationStarts() {
    assertThat(flyway.info().applied())
        .extracting(migration -> migration.getVersion().toString())
        .containsExactly("1", "202612271650", "202612271651");
    assertThat(flyway.validateWithResult().validationSuccessful).isTrue();
  }

  @Test
  void shouldUsePolishCollation_whenDatabaseAndConnectionAreQueried() {
    assertThat(query("SELECT @@collation_server")).isEqualTo(COLLATION);
    assertThat(query("SELECT @@collation_database")).isEqualTo(COLLATION);
    assertThat(query("SELECT @@collation_connection")).isEqualTo(COLLATION);
  }

  @Test
  void shouldTellPolishLettersApart_whenTextsAreCompared() {
    assertThat(query("SELECT 'Łukasz' = 'Lukasz'")).isEqualTo("0");
  }

  @Test
  void shouldIgnoreCase_whenTextsAreCompared() {
    assertThat(query("SELECT 'ola' = 'Ola'")).isEqualTo("1");
  }

  @Test
  void shouldUseUtcSession_whenConnectionIsOpened() {
    assertThat(query("SELECT @@session.time_zone")).isEqualTo("+00:00");
  }

  @Test
  void shouldPinHibernateToUtc_whenEntityManagerIsBuilt() {
    assertThat(entityManagerFactory.getProperties())
        .containsEntry("hibernate.jdbc.time_zone", "UTC");
  }

  @Test
  void shouldReturnUpWithoutDetails_whenDatabaseIsReachable() throws Exception {
    mvc.perform(get("/actuator/health"))
        .andExpect(status().isOk())
        .andExpect(content().json("{\"status\": \"UP\"}", JsonCompareMode.STRICT));
  }

  @Test
  void shouldReturnNotFound_whenEnvEndpointIsRequested() throws Exception {
    mvc.perform(get("/actuator/env").with(user("test"))).andExpect(status().isNotFound());
  }

  @Test
  void shouldReturnNotFound_whenBeansEndpointIsRequested() throws Exception {
    mvc.perform(get("/actuator/beans").with(user("test"))).andExpect(status().isNotFound());
  }

  private String query(String sql) {
    return jdbc.queryForObject(sql, String.class);
  }
}
