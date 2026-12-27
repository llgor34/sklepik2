package pl.breakpoint.foundation.devsale;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mariadb.MariaDBContainer;
import pl.breakpoint.BreakPointApplication;
import pl.breakpoint.MariaDbContainer;
import pl.breakpoint.TestSecrets;
import pl.breakpoint.foundation.contracts.AppliedDiscount;
import pl.breakpoint.foundation.contracts.ItemKind;
import pl.breakpoint.foundation.contracts.SaleCompleted;
import pl.breakpoint.foundation.contracts.SaleCorrected;
import pl.breakpoint.foundation.contracts.SaleSnapshot;
import pl.breakpoint.foundation.values.Money;
import tools.jackson.databind.json.JsonMapper;

@Testcontainers
class TestSaleEndpointTest {

  private static final String PATH = "/api/v1/dev/test-sales";
  private static final String COMPLETED = "{\"type\": \"COMPLETED\"}";

  @Container static final MariaDBContainer DATABASE = MariaDbContainer.create();

  @Test
  void shouldSendACompletedAndThenACorrectedSale_whenDevProfileIsActive() throws Exception {
    try (ConfigurableApplicationContext context = start("dev");
        HttpClient client = client()) {
      Listener listener = context.getBean(Listener.class);
      String token = login(client, context);

      assertThat(post(client, context, PATH, COMPLETED, token).statusCode()).isEqualTo(200);
      assertThat(post(client, context, PATH, "{\"type\": \"CORRECTED\"}", token).statusCode())
          .isEqualTo(200);

      await().atMost(Duration.ofSeconds(10)).until(() -> listener.received().size() == 2);
      SaleCorrected correction =
          (SaleCorrected)
              listener.received().stream().filter(SaleCorrected.class::isInstance).findAny().get();
      assertThat(listener.received()).contains(new SaleCompleted(correction.before()));
      assertThat(correction.after().sale().revision()).isEqualTo(2);
      assertSample(correction.before());
    }
  }

  // A bun (the first sample product) and two hot dogs, with 10 % off the hot dogs.
  private static void assertSample(SaleSnapshot sale) {
    assertThat(sale.lines())
        .extracting(line -> line.item().kind())
        .containsExactly(ItemKind.PRODUCT, ItemKind.ARTICLE);
    assertThat(sale.payment().discount()).isEqualTo(new AppliedDiscount("RABAT10", Money.of(140)));
    assertThat(sale.payment().total()).isEqualTo(Money.of(150 + 1260));
    assertThat(sale.breaks().sale()).isNotNull();
    assertThat(sale.breaks().pickup()).isNotNull();
  }

  @Test
  void shouldNeedALoginAndAType_whenDevProfileIsActive() throws Exception {
    try (ConfigurableApplicationContext context = start("dev");
        HttpClient client = client()) {
      assertThat(post(client, context, PATH, COMPLETED, null).statusCode()).isEqualTo(401);
      assertThat(post(client, context, PATH, "{}", login(client, context)).statusCode())
          .isEqualTo(400);
    }
  }

  @ParameterizedTest
  @ValueSource(strings = {"test", "prod", "", "dev,prod"})
  void shouldNotExist_whenTheProfileIsNotDev(String profiles) throws Exception {
    try (ConfigurableApplicationContext context = start(profiles);
        HttpClient client = client()) {
      HttpResponse<String> response =
          post(client, context, PATH, COMPLETED, login(client, context));

      assertThat(response.statusCode()).isEqualTo(404);
      assertThat(response.body()).contains("\"code\":\"NOT_FOUND\"");
    }
  }

  private static String login(HttpClient client, ConfigurableApplicationContext context)
      throws IOException, InterruptedException {
    String body =
        "{\"username\": \"%s\", \"password\": \"%s\"}"
            .formatted(TestSecrets.ADMIN_USERNAME, TestSecrets.ADMIN_PASSWORD);
    HttpResponse<String> response = post(client, context, "/api/v1/auth/login", body, null);
    return JsonMapper.shared().readTree(response.body()).get("accessToken").asString();
  }

  private static HttpResponse<String> post(
      HttpClient client,
      ConfigurableApplicationContext context,
      String path,
      String body,
      String token)
      throws IOException, InterruptedException {
    String port = context.getEnvironment().getProperty("local.server.port");
    HttpRequest.Builder request =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(body));
    if (token != null) {
      request.header("Authorization", "Bearer " + token);
    }
    return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
  }

  private static HttpClient client() {
    return HttpClient.newBuilder().proxy(HttpClient.Builder.NO_PROXY).build();
  }

  private static ConfigurableApplicationContext start(String profiles) {
    // Without the machine's variables, so that SPRING_PROFILES_ACTIVE cannot leak in.
    StandardEnvironment environment = new StandardEnvironment();
    environment.getPropertySources().remove("systemEnvironment");
    List<String> arguments =
        new ArrayList<>(
            List.of(
                "--MARIADB_HOST=" + DATABASE.getHost(),
                "--MARIADB_PORT=" + DATABASE.getFirstMappedPort(),
                "--MARIADB_DATABASE=" + DATABASE.getDatabaseName(),
                "--MARIADB_USER=" + DATABASE.getUsername(),
                "--MARIADB_PASSWORD=" + DATABASE.getPassword(),
                "--BREAKPOINT_JWT_KEY=" + TestSecrets.JWT_KEY,
                "--BREAKPOINT_ADMIN_USERNAME=" + TestSecrets.ADMIN_USERNAME,
                "--BREAKPOINT_ADMIN_PASSWORD=" + TestSecrets.ADMIN_PASSWORD));
    if (!profiles.isEmpty()) {
      arguments.add("--spring.profiles.active=" + profiles);
    }
    return new SpringApplicationBuilder(BreakPointApplication.class, Listener.class)
        .environment(environment)
        .properties("server.port=0")
        .run(arguments.toArray(String[]::new));
  }

  static class Listener {
    private final List<Object> received = new CopyOnWriteArrayList<>();

    // Read through a method: the bean is a proxy, whose own fields stay empty.
    List<Object> received() {
      return received;
    }

    @ApplicationModuleListener
    void on(SaleCompleted event) {
      received.add(event);
    }

    @ApplicationModuleListener
    void on(SaleCorrected event) {
      received.add(event);
    }
  }
}
