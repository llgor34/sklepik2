package pl.breakpoint.foundation.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublisher;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.mariadb.MariaDBContainer;
import pl.breakpoint.MariaDbContainer;
import pl.breakpoint.TestSecrets;

/** Over a real port, because the length and the transfer encoding are the server's business. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("dev")
class BodyLimitTest {

  private static final int LIMIT = 64 * 1024;
  private static final String LOGIN = "/api/v1/auth/login";
  private static final String FRONTEND = "http://localhost:4200";

  @ServiceConnection static final MariaDBContainer DATABASE = MariaDbContainer.create();

  static {
    DATABASE.start();
  }

  @LocalServerPort private int port;

  @DynamicPropertySource
  static void secrets(DynamicPropertyRegistry registry) {
    TestSecrets.register(registry);
  }

  @ParameterizedTest
  @ValueSource(booleans = {false, true})
  void shouldReadTheBody_whenItHasExactlyTheLimit(boolean chunked) throws Exception {
    assertThat(send(LOGIN, body(LIMIT, chunked)).statusCode()).isEqualTo(401);
  }

  @ParameterizedTest
  @ValueSource(booleans = {false, true})
  void shouldReturnPayloadTooLarge_whenTheBodyIsOneByteOver(boolean chunked) throws Exception {
    assertTooLarge(send(LOGIN, body(LIMIT + 1, chunked)), LOGIN);
  }

  @Test
  void shouldReturnPayloadTooLarge_whenAChunkedBodyHasOneHugeValue() throws Exception {
    String json = "{\"username\": \"a\", \"password\": \"" + "x".repeat(4 * LIMIT) + "\"}";

    assertTooLarge(send(LOGIN, chunked(json)), LOGIN);
  }

  // The server decodes the path when routing, so the limit must not depend on how it is written.
  @Test
  void shouldReturnPayloadTooLarge_whenThePathIsEncoded() throws Exception {
    HttpResponse<String> response = send("/%61pi/v1/auth/login", body(LIMIT + 1, false));

    assertThat(response.statusCode()).isEqualTo(413);
  }

  // Spring reads such a body in a filter of its own, before the controller.
  @Test
  void shouldReturnPayloadTooLarge_whenAChunkedFormIsSentWithPut() throws Exception {
    HttpRequest request =
        request(LOGIN)
            .header("Content-Type", "application/x-www-form-urlencoded")
            .PUT(chunked("a=" + "x".repeat(LIMIT)))
            .build();

    assertTooLarge(exchange(request), LOGIN);
  }

  // Spring rebuilds such a body from the parameters, which the server reads by itself.
  @Test
  void shouldReturnPayloadTooLarge_whenAChunkedFormIsSentWithPost() throws Exception {
    HttpRequest request =
        request(LOGIN)
            .header("Content-Type", "application/x-www-form-urlencoded")
            .POST(chunked("a=" + "x".repeat(LIMIT)))
            .build();

    assertTooLarge(exchange(request), LOGIN);
  }

  private static void assertTooLarge(HttpResponse<String> response, String path) {
    assertThat(response.statusCode()).isEqualTo(413);
    assertThat(response.headers().firstValue("Content-Type")).contains("application/problem+json");
    assertThat(response.headers().allValues("Access-Control-Allow-Origin"))
        .containsExactly(FRONTEND);
    assertThat(response.body())
        .contains(
            "\"status\":413",
            "\"code\":\"PAYLOAD_TOO_LARGE\"",
            "\"detail\":\"Żądanie jest zbyt duże.\"",
            "\"instance\":\"" + path + "\"");
  }

  private static BodyPublisher body(int bytes, boolean chunked) {
    String json = "{\"username\": \"nobody\", \"password\": \"wrong\"}";
    String padded = json + " ".repeat(bytes - json.length());
    return chunked ? chunked(padded) : BodyPublishers.ofString(padded);
  }

  // A publisher of unknown length is sent chunked.
  private static BodyPublisher chunked(String text) {
    byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
    return BodyPublishers.ofInputStream(() -> new ByteArrayInputStream(bytes));
  }

  private HttpResponse<String> send(String path, BodyPublisher body)
      throws IOException, InterruptedException {
    return exchange(request(path).header("Content-Type", "application/json").POST(body).build());
  }

  private HttpRequest.Builder request(String path) {
    return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
        .header("Origin", FRONTEND);
  }

  private static HttpResponse<String> exchange(HttpRequest request)
      throws IOException, InterruptedException {
    try (HttpClient client = HttpClient.newBuilder().proxy(HttpClient.Builder.NO_PROXY).build()) {
      return client.send(request, BodyHandlers.ofString());
    }
  }
}
