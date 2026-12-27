package pl.breakpoint;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.StandardEnvironment;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mariadb.MariaDBContainer;

@Testcontainers
class StartupConfigurationTest {

  @Container static final MariaDBContainer DATABASE = MariaDbContainer.create();

  @BeforeEach
  void emptyDatabase() throws SQLException {
    execute(
        "DROP TABLE IF EXISTS refresh_token, login_session, account, setting, event_publication,"
            + " flyway_schema_history");
  }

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
    try (ConfigurableApplicationContext context = start(complete())) {
      assertThat(context.isRunning()).isTrue();
    }
  }

  @Test
  void shouldCreateOneAdmin_whenThereIsNoAccountAndNotAgainLater() throws SQLException {
    start(complete()).close();
    start(complete("--BREAKPOINT_ADMIN_USERNAME=second.admin")).close();

    assertThat(accounts()).containsExactly("first.admin ADMIN 1");
    assertThat(text("SELECT password_hash FROM account"))
        .startsWith("$2a$")
        .doesNotContain(TestSecrets.ADMIN_PASSWORD);
  }

  @Test
  void shouldStartWithoutAdminVariables_whenAnAccountExists() {
    start(complete()).close();

    try (ConfigurableApplicationContext context =
        start(complete("--BREAKPOINT_ADMIN_USERNAME=", "--BREAKPOINT_ADMIN_PASSWORD="))) {
      assertThat(context.isRunning()).isTrue();
    }
  }

  @ParameterizedTest
  @ValueSource(strings = {"--BREAKPOINT_ADMIN_USERNAME=", "--BREAKPOINT_ADMIN_PASSWORD="})
  void shouldFailClearly_whenThereIsNoAccountAndAVariableIsMissing(String missing) {
    assertThatThrownBy(() -> start(complete(missing)))
        .hasStackTraceContaining(
            "There is no account yet: set BREAKPOINT_ADMIN_USERNAME and"
                + " BREAKPOINT_ADMIN_PASSWORD.");
  }

  @Test
  void shouldFailWithoutShowingIt_whenAdminPasswordHas11Characters() {
    String elevenCharacters = TestSecrets.random(32).substring(0, 11);

    assertThatThrownBy(() -> start(complete("--BREAKPOINT_ADMIN_PASSWORD=" + elevenCharacters)))
        .hasStackTraceContaining("BREAKPOINT_ADMIN_PASSWORD needs at least 12 characters")
        .satisfies(error -> assertThat(trace(error)).doesNotContain(elevenCharacters));
  }

  @Test
  void shouldStart_whenAdminPasswordHas12Characters() {
    String twelveCharacters = TestSecrets.random(32).substring(0, 12);

    start(complete("--BREAKPOINT_ADMIN_PASSWORD=" + twelveCharacters)).close();
  }

  @Test
  void shouldFail_whenThereIsNoJwtKey() {
    assertThatThrownBy(() -> start(complete("--BREAKPOINT_JWT_KEY=")))
        .hasStackTraceContaining("BREAKPOINT_JWT_KEY must be set and have at least 32 bytes.");
  }

  @Test
  void shouldFailWithoutShowingIt_whenJwtKeyHas31Bytes() {
    String shortKey = TestSecrets.random(32).substring(0, 31);

    assertThatThrownBy(() -> start(complete("--BREAKPOINT_JWT_KEY=" + shortKey)))
        .hasStackTraceContaining("BREAKPOINT_JWT_KEY must be set and have at least 32 bytes.")
        .satisfies(error -> assertThat(trace(error)).doesNotContain(shortKey));
  }

  // A generated password may well contain these; they are data, not expressions.
  @ParameterizedTest
  @ValueSource(strings = {"${x}", "#{1+1}", "${MARIADB_USER}"})
  void shouldTakeTheSecretsLiterally_whenTheyLookLikeExpressions(String expression)
      throws Exception {
    String password = TestSecrets.random(12) + expression;
    String key = TestSecrets.random(32) + expression;
    PrintStream console = System.out;
    ByteArrayOutputStream output = new ByteArrayOutputStream();
    System.setOut(new PrintStream(output, true, StandardCharsets.UTF_8));

    try (ConfigurableApplicationContext context =
        start(complete("--BREAKPOINT_ADMIN_PASSWORD=" + password, "--BREAKPOINT_JWT_KEY=" + key))) {
      assertThat(loginStatus(context, password)).isEqualTo(200);
    } finally {
      System.setOut(console);
    }

    assertThat(output.toString(StandardCharsets.UTF_8)).doesNotContain(password, key);
  }

  private static int loginStatus(ConfigurableApplicationContext context, String password)
      throws IOException, InterruptedException {
    String port = context.getEnvironment().getProperty("local.server.port");
    String body =
        "{\"username\": \"%s\", \"password\": \"%s\"}"
            .formatted(TestSecrets.ADMIN_USERNAME, password);
    HttpRequest request =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/auth/login"))
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(body))
            .build();
    try (HttpClient client = HttpClient.newBuilder().proxy(HttpClient.Builder.NO_PROXY).build()) {
      return client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
    }
  }

  /** Everything the dev profile needs; a later argument replaces an earlier one. */
  private static String[] complete(String... changes) {
    Map<String, String> arguments = new LinkedHashMap<>();
    List<String> all = new ArrayList<>(List.of(databaseArguments("dev")));
    all.add("--MARIADB_PASSWORD=" + DATABASE.getPassword());
    all.add("--BREAKPOINT_JWT_KEY=" + TestSecrets.JWT_KEY);
    all.add("--BREAKPOINT_ADMIN_USERNAME=" + TestSecrets.ADMIN_USERNAME);
    all.add("--BREAKPOINT_ADMIN_PASSWORD=" + TestSecrets.ADMIN_PASSWORD);
    all.addAll(List.of(changes));
    all.forEach(a -> arguments.put(a.substring(0, a.indexOf('=')), a));
    return arguments.values().toArray(String[]::new);
  }

  private static String trace(Throwable error) {
    StringWriter trace = new StringWriter();
    error.printStackTrace(new PrintWriter(trace));
    return trace.toString();
  }

  private static List<String> accounts() throws SQLException {
    List<String> found = new ArrayList<>();
    try (Connection connection = connect();
        ResultSet rows =
            connection
                .createStatement()
                .executeQuery("SELECT username, role, active FROM account")) {
      while (rows.next()) {
        found.add(rows.getString(1) + " " + rows.getString(2) + " " + rows.getInt(3));
      }
    }
    return found;
  }

  private static String text(String sql) throws SQLException {
    try (Connection connection = connect();
        ResultSet rows = connection.createStatement().executeQuery(sql)) {
      rows.next();
      return rows.getString(1);
    }
  }

  private static void execute(String sql) throws SQLException {
    try (Connection connection = connect()) {
      connection.createStatement().execute(sql);
    }
  }

  private static Connection connect() throws SQLException {
    return DriverManager.getConnection(
        DATABASE.getJdbcUrl(), DATABASE.getUsername(), DATABASE.getPassword());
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
