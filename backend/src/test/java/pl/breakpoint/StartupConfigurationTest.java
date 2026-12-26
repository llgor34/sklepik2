package pl.breakpoint;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.StandardEnvironment;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mariadb.MariaDBContainer;

@Testcontainers
class StartupConfigurationTest {

  @Container static final MariaDBContainer DATABASE = MariaDbContainer.create();

  @Test
  void shouldFailToStart_whenNoProfileAndNoVariablesAreSet() {
    assertThatThrownBy(() -> start()).hasStackTraceContaining("${MARIADB_");
  }

  @Test
  void shouldFailToStart_whenDevProfileHasNoPassword() {
    assertThatThrownBy(() -> start(databaseArguments("dev")))
        .hasStackTraceContaining("Access denied");
  }

  @Test
  void shouldFailToStart_whenProdProfileHasNoPassword() {
    assertThatThrownBy(() -> start(databaseArguments("prod")))
        .hasStackTraceContaining("Access denied");
  }

  @Test
  void shouldStart_whenDevProfileHasThePassword() {
    List<String> arguments = new ArrayList<>(List.of(databaseArguments("dev")));
    arguments.add("--MARIADB_PASSWORD=" + DATABASE.getPassword());

    try (ConfigurableApplicationContext context = start(arguments.toArray(String[]::new))) {
      assertThat(context.isRunning()).isTrue();
    }
  }

  private static String[] databaseArguments(String profile) {
    return new String[] {
      "--spring.profiles.active=" + profile,
      "--MARIADB_HOST=" + DATABASE.getHost(),
      "--MARIADB_PORT=" + DATABASE.getFirstMappedPort(),
      "--MARIADB_DATABASE=" + DATABASE.getDatabaseName(),
      "--MARIADB_USER=" + DATABASE.getUsername()
    };
  }

  private static ConfigurableApplicationContext start(String... arguments) {
    // Without the machine's variables, so that a developer's own settings cannot leak in.
    StandardEnvironment environment = new StandardEnvironment();
    environment.getPropertySources().remove("systemEnvironment");
    return new SpringApplicationBuilder(BreakPointApplication.class)
        .environment(environment)
        .properties("server.port=0")
        .run(arguments);
  }
}
