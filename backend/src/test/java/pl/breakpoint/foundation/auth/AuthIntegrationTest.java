package pl.breakpoint.foundation.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.mariadb.MariaDBContainer;
import pl.breakpoint.MariaDbContainer;
import pl.breakpoint.TestSecrets;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The whole application with a real database and a clock the test moves. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(AuthIntegrationTest.TestTime.class)
abstract class AuthIntegrationTest {

  static final Instant START = Instant.parse("2026-01-15T08:00:00.123456Z");
  static final String PASSWORD = TestSecrets.random(18);
  static final String ADDRESS = "192.0.2.10";

  private static final AtomicInteger NAMES = new AtomicInteger();

  // Shared by all subclasses, like the cached application context; removed when the JVM ends.
  @ServiceConnection static final MariaDBContainer DATABASE = MariaDbContainer.create();

  static {
    DATABASE.start();
  }

  @Autowired MockMvc mvc;
  @Autowired AccountRepository accounts;
  @Autowired PasswordEncoder passwords;
  @Autowired JdbcTemplate jdbc;
  @Autowired MutableClock clock;

  @DynamicPropertySource
  static void secrets(DynamicPropertyRegistry registry) {
    TestSecrets.register(registry);
  }

  @BeforeEach
  void resetTime() {
    clock.set(START);
  }

  /** A new name each time, so that the attempt limiter starts from nothing. */
  Account account(Role role) {
    String username = "user.nr" + NAMES.incrementAndGet();
    return accounts.save(
        new Account(
            username, new Account.PersonName("Anna", "Nowak"), passwords.encode(PASSWORD), role));
  }

  MvcResult login(String username, String password) throws Exception {
    return login(username, password, ADDRESS);
  }

  MvcResult login(String username, String password, String address) throws Exception {
    String body =
        JsonMapper.shared()
            .createObjectNode()
            .put("username", username)
            .put("password", password)
            .toString();
    return mvc.perform(loginRequest(body, address)).andReturn();
  }

  static MockHttpServletRequestBuilder loginRequest(String body, String address) {
    return post("/api/v1/auth/login")
        .contentType(MediaType.APPLICATION_JSON)
        .content(body)
        .with(request -> {
          request.setRemoteAddr(address);
          return request;
        });
  }

  Login signIn(Account account) throws Exception {
    return Login.of(login(account.username(), PASSWORD));
  }

  MvcResult refresh(String refreshToken) throws Exception {
    return mvc.perform(post("/api/v1/auth/refresh").cookie(cookie(refreshToken))).andReturn();
  }

  int statusOfMe(String accessToken) throws Exception {
    return mvc.perform(me(accessToken)).andReturn().getResponse().getStatus();
  }

  static MockHttpServletRequestBuilder me(String accessToken) {
    return get("/api/v1/auth/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken);
  }

  static Cookie cookie(String refreshToken) {
    return new Cookie(RefreshCookie.NAME, refreshToken);
  }

  static JsonNode json(MvcResult result) throws Exception {
    return JsonMapper.shared().readTree(result.getResponse().getContentAsString());
  }

  record Login(String accessToken, String refreshToken) {

    static Login of(MvcResult result) throws Exception {
      if (result.getResponse().getStatus() != 200) {
        throw new AssertionError("Not signed in: " + result.getResponse().getStatus());
      }
      return new Login(
          json(result).get("accessToken").asString(),
          result.getResponse().getCookie(RefreshCookie.NAME).getValue());
    }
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
