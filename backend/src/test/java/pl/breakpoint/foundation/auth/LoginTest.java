package pl.breakpoint.foundation.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MvcResult;

class LoginTest extends AuthIntegrationTest {

  @MockitoSpyBean private org.springframework.security.crypto.password.PasswordEncoder encoder;

  @Test
  void shouldReturnTokenAndUser_whenDataIsRight() throws Exception {
    Account account = account(Role.CASHIER);

    MvcResult result = login(account.username(), PASSWORD);

    assertThat(result.getResponse().getStatus()).isEqualTo(200);
    assertThat(json(result).get("expiresIn").asInt()).isEqualTo(900);
    assertThat(json(result).get("accessToken").asString().split("\\.")).hasSize(3);
    assertThat(json(result).get("user").toString())
        .isEqualTo(
            """
            {"username":"%s","firstName":"Anna","lastName":"Nowak","role":"CASHIER",\
            "permissions":["SALE_CREATE","CUSTOMER_MANAGE","ORDER_VIEW","ORDER_STATUS_CHANGE"]}\
            """
                .formatted(account.username()));
    assertThat(result.getResponse().getContentAsString()).doesNotContain("refresh");
  }

  @Test
  void shouldSetProtectedCookieFor12Hours_whenDataIsRight() throws Exception {
    MvcResult result = login(account(Role.CASHIER).username(), PASSWORD);

    assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE))
        .startsWith("breakpoint_refresh=")
        .contains("Path=/api/v1/auth", "Max-Age=43200", "Secure", "HttpOnly", "SameSite=Strict")
        .doesNotContain("Domain=");
  }

  @Test
  void shouldStoreOnlyTheHash_whenARefreshTokenIsIssued() throws Exception {
    String token = signIn(account(Role.CASHIER)).refreshToken();

    assertThat(token).hasSizeGreaterThanOrEqualTo(43);
    assertThat(storedHashes(token)).isZero();
    assertThat(storedHashes(SecretTokens.hash(token))).isEqualTo(1);
  }

  private int storedHashes(String value) {
    return jdbc.queryForObject(
        "SELECT COUNT(*) FROM refresh_token WHERE token_hash = ?", Integer.class, value);
  }

  @Test
  void shouldIgnoreCaseAndSurroundingSpaces_whenUsernameIsCompared() throws Exception {
    Account account = account(Role.CASHIER);

    MvcResult result = login(" " + account.username().toUpperCase() + " ", PASSWORD);

    assertThat(result.getResponse().getStatus()).isEqualTo(200);
  }

  // The collation would find the account; each variant would otherwise get its own attempt count.
  @ParameterizedTest
  @ValueSource(strings = {"\u00ad", "\u200b", "\u0000"})
  void shouldRefuse_whenUsernameHasAnInvisibleCharacter(String invisible) throws Exception {
    Account account = account(Role.CASHIER);

    MvcResult result = login("us" + invisible + account.username().substring(2), PASSWORD);

    assertThat(result.getResponse().getStatus()).isEqualTo(401);
  }

  @Test
  void shouldGiveTheSameAnswer_whenPasswordIsWrongUserIsUnknownOrInactive() throws Exception {
    Account active = account(Role.CASHIER);
    Account inactive = account(Role.CASHIER);
    inactive.deactivate();
    accounts.save(inactive);
    clearInvocations(encoder);

    List<MvcResult> results =
        List.of(
            login(active.username(), PASSWORD + "x"),
            login("nobody.at.all", PASSWORD),
            login(inactive.username(), PASSWORD));

    for (MvcResult result : results) {
      assertThat(result.getResponse().getStatus()).isEqualTo(401);
      assertThat(result.getResponse().getContentType()).isEqualTo("application/problem+json");
      assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).isNull();
      assertThat(result.getResponse().getContentAsString())
          .isEqualTo(results.getFirst().getResponse().getContentAsString());
    }
    assertThat(json(results.getFirst()).get("code").asString()).isEqualTo("INVALID_CREDENTIALS");
    // One password check each, also without an account: similar time.
    verify(encoder, times(3)).matches(any(), any());
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "{}",
        "{\"username\": \"\", \"password\": \"\"}",
        "{\"username\": \"   \", \"password\": \"\"}"
      })
  void shouldNameBothFields_whenTheyAreMissing(String body) throws Exception {
    MvcResult result = mvc.perform(loginRequest(body, ADDRESS)).andReturn();

    assertThat(result.getResponse().getStatus()).isEqualTo(400);
    assertThat(json(result).get("code").asString()).isEqualTo("BAD_REQUEST");
    assertThat(json(result).get("errors").findValuesAsString("field"))
        .containsOnly("username", "password");
    assertThat(json(result).get("errors").findValuesAsString("message"))
        .contains("Pole jest wymagane.");
  }

  @Test
  void shouldAccept_whenUsernameHas50CharactersAndPassword72Bytes() throws Exception {
    MvcResult result = login("u".repeat(50), "ł".repeat(36));

    assertThat(result.getResponse().getStatus()).isEqualTo(401);
  }

  @Test
  void shouldRefuse_whenUsernameHas51Characters() throws Exception {
    MvcResult result = login("u".repeat(51), PASSWORD);

    assertThat(result.getResponse().getStatus()).isEqualTo(400);
    assertThat(json(result).get("errors").findValuesAsString("field")).containsExactly("username");
  }

  @Test
  void shouldRefuseWithoutEchoingIt_whenPasswordHas73Bytes() throws Exception {
    String tooLong = "ł".repeat(36) + "x";

    MvcResult result = login("somebody", tooLong);

    assertThat(result.getResponse().getStatus()).isEqualTo(400);
    assertThat(json(result).get("errors").findValuesAsString("field")).containsExactly("password");
    assertThat(result.getResponse().getContentAsString()).doesNotContain(tooLong);
  }

  @Test
  void shouldStillLogIn_whenAnInvalidAccessTokenIsSentAlong() throws Exception {
    String body =
        "{\"username\": \"%s\", \"password\": \"%s\"}"
            .formatted(account(Role.CASHIER).username(), PASSWORD);

    mvc.perform(loginRequest(body, ADDRESS).header(HttpHeaders.AUTHORIZATION, "Bearer not-a-token"))
        .andExpect(status().isOk());
  }

  @Test
  void shouldRefuseWithRetryAfter_whenFiveAttemptsWereWrong() throws Exception {
    Account account = account(Role.CASHIER);
    failFiveTimes(account.username());
    String body =
        "{\"username\": \"%s\", \"password\": \"%s\"}".formatted(account.username(), PASSWORD);

    mvc.perform(loginRequest(body, ADDRESS))
        .andExpect(status().isTooManyRequests())
        .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(
            content()
                .json(
                    """
                    {"type": "about:blank", "title": "Too Many Requests", "status": 429,
                     "detail": "Zbyt wiele nieudanych prób logowania. Spróbuj ponownie za kilka minut.",
                     "instance": "/api/v1/auth/login", "code": "TOO_MANY_ATTEMPTS"}
                    """,
                    JsonCompareMode.STRICT));
    assertThat(login(account.username(), PASSWORD).getResponse().getHeader("Retry-After"))
        .isEqualTo("300");
  }

  @Test
  void shouldAllowAgain_whenFiveMinutesHavePassedSinceTheBlock() throws Exception {
    Account account = account(Role.CASHIER);
    failFiveTimes(account.username());

    clock.advance(Duration.ofMinutes(5));

    assertThat(login(account.username(), PASSWORD).getResponse().getStatus()).isEqualTo(200);
  }

  @Test
  void shouldNotLockOut_whenTheSameUserComesFromAnotherAddress() throws Exception {
    Account account = account(Role.CASHIER);
    failFiveTimes(account.username());

    MvcResult result = login(account.username(), PASSWORD, "192.0.2.99");

    assertThat(result.getResponse().getStatus()).isEqualTo(200);
  }

  @Test
  void shouldIgnoreTheForwardedHeader_whenAttemptsAreCounted() throws Exception {
    Account account = account(Role.CASHIER);
    failFiveTimes(account.username());
    String body =
        "{\"username\": \"%s\", \"password\": \"%s\"}".formatted(account.username(), PASSWORD);

    mvc.perform(loginRequest(body, ADDRESS).header("X-Forwarded-For", "192.0.2.200"))
        .andExpect(status().isTooManyRequests());
  }

  @Test
  void shouldForgetWrongAttempts_whenALoginSucceeds() throws Exception {
    Account account = account(Role.CASHIER);
    for (int i = 0; i < 4; i++) {
      login(account.username(), "wrong");
    }
    login(account.username(), PASSWORD);
    for (int i = 0; i < 4; i++) {
      login(account.username(), "wrong");
    }

    assertThat(login(account.username(), PASSWORD).getResponse().getStatus()).isEqualTo(200);
  }

  @Test
  void shouldCheckAtMostFivePasswords_whenAttemptsArriveTogether() throws Exception {
    Account account = account(Role.CASHIER);
    List<Callable<Integer>> attempts = new ArrayList<>();
    for (int i = 0; i < 20; i++) {
      attempts.add(() -> login(account.username(), "wrong").getResponse().getStatus());
    }
    List<Integer> statuses = new ArrayList<>();

    try (var threads = Executors.newFixedThreadPool(20)) {
      for (var future : threads.invokeAll(attempts)) {
        statuses.add(future.get());
      }
    }

    assertThat(statuses).filteredOn(status -> status == 401).hasSize(5);
    assertThat(statuses).filteredOn(status -> status == 429).hasSize(15);
  }

  private void failFiveTimes(String username) throws Exception {
    for (int i = 0; i < 5; i++) {
      assertThat(login(username, "wrong").getResponse().getStatus()).isEqualTo(401);
    }
  }
}
