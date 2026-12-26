package pl.breakpoint.foundation.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MvcResult;

class RefreshAndLogoutTest extends AuthIntegrationTest {

  @Test
  void shouldGiveNewTokens_whenTheRefreshTokenIsUnused() throws Exception {
    Login first = signIn(account(Role.CASHIER));
    clock.advance(Duration.ofMinutes(1));

    Login second = Login.of(refresh(first.refreshToken()));

    assertThat(second.refreshToken()).isNotEqualTo(first.refreshToken());
    assertThat(second.accessToken()).isNotEqualTo(first.accessToken());
    assertThat(statusOfMe(second.accessToken())).isEqualTo(200);
    Login.of(refresh(second.refreshToken()));
  }

  @Test
  void shouldOnlyRefuse_whenAUsedTokenComesBackWithin10Seconds() throws Exception {
    Login first = signIn(account(Role.CASHIER));
    Login second = Login.of(refresh(first.refreshToken()));
    clock.advance(Duration.ofSeconds(10));

    MvcResult again = refresh(first.refreshToken());

    assertSessionExpired(again);
    assertThat(again.getResponse().getHeader(HttpHeaders.SET_COOKIE)).isNull();
    Login.of(refresh(second.refreshToken()));
  }

  @Test
  void shouldEndTheWholeLogin_whenAUsedTokenComesBackAfter10Seconds() throws Exception {
    Account account = account(Role.CASHIER);
    Login first = signIn(account);
    Login other = signIn(account);
    Login second = Login.of(refresh(first.refreshToken()));
    clock.advance(Duration.ofSeconds(10).plusMillis(1));

    MvcResult stolen = refresh(first.refreshToken());

    assertSessionExpired(stolen);
    assertCookieDeleted(stolen);
    assertSessionExpired(refresh(second.refreshToken()));
    assertThat(statusOfMe(second.accessToken())).isEqualTo(401);
    Login.of(refresh(other.refreshToken()));
  }

  @Test
  void shouldExpire12HoursAfterLogin_evenWhenRefreshed() throws Exception {
    Login first = signIn(account(Role.CASHIER));
    clock.advance(Duration.ofHours(12).minusSeconds(1));
    MvcResult last = refresh(first.refreshToken());
    assertThat(last.getResponse().getHeader(HttpHeaders.SET_COOKIE)).contains("Max-Age=1;");
    clock.advance(Duration.ofSeconds(1));

    MvcResult late = refresh(Login.of(last).refreshToken());

    assertSessionExpired(late);
    assertCookieDeleted(late);
    // The access token keeps its own 15 minutes.
    assertThat(statusOfMe(Login.of(last).accessToken())).isEqualTo(200);
  }

  @Test
  void shouldRefuseAndDeleteCookie_whenTokenIsUnknown() throws Exception {
    MvcResult result = refresh("unknown");

    assertSessionExpired(result);
    assertCookieDeleted(result);
  }

  @Test
  void shouldRefuseAndDeleteCookie_whenThereIsNoCookie() throws Exception {
    MvcResult result = mvc.perform(post("/api/v1/auth/refresh")).andReturn();

    assertSessionExpired(result);
    assertCookieDeleted(result);
  }

  @Test
  void shouldRefuse_whenTheAccountIsNoLongerActive() throws Exception {
    Account account = account(Role.CASHIER);
    Login login = signIn(account);
    account.deactivate();
    accounts.save(account);

    MvcResult result = refresh(login.refreshToken());

    assertSessionExpired(result);
    assertCookieDeleted(result);
  }

  @Test
  void shouldLetExactlyOneWin_whenTwoRefreshesComeAtTheSameMoment() throws Exception {
    Account account = account(Role.CASHIER);

    for (int round = 0; round < 15; round++) {
      Login login = signIn(account);
      List<MvcResult> results = refreshTogether(login.refreshToken());

      assertThat(results)
          .extracting(result -> result.getResponse().getStatus())
          .containsExactlyInAnyOrder(200, 401);
      for (MvcResult result : results) {
        if (result.getResponse().getStatus() == 200) {
          Login.of(refresh(Login.of(result).refreshToken()));
        } else {
          assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).isNull();
        }
      }
    }
  }

  @Test
  void shouldEndTheLoginAndDeleteCookie_whenLoggingOut() throws Exception {
    Login login = signIn(account(Role.CASHIER));

    MvcResult result = logout(login.refreshToken());

    assertThat(result.getResponse().getStatus()).isEqualTo(204);
    assertCookieDeleted(result);
    assertSessionExpired(refresh(login.refreshToken()));
    assertThat(statusOfMe(login.accessToken())).isEqualTo(401);
  }

  @Test
  void shouldStillAnswer204_whenAlreadyLoggedOut() throws Exception {
    Login login = signIn(account(Role.CASHIER));
    logout(login.refreshToken());

    assertThat(logout(login.refreshToken()).getResponse().getStatus()).isEqualTo(204);
    assertThat(logout("unknown").getResponse().getStatus()).isEqualTo(204);
    mvc.perform(post("/api/v1/auth/logout").header(HttpHeaders.AUTHORIZATION, "Bearer expired"))
        .andExpect(status().isNoContent());
  }

  @Test
  void shouldRemoveExpiredLogins_whenSomebodyLogsInLater() throws Exception {
    Account account = account(Role.CASHIER);
    signIn(account);
    clock.advance(Duration.ofHours(12).plusMinutes(16));

    signIn(account);

    assertThat(count("login_session WHERE account_id = " + account.id())).isEqualTo(1);
    assertThat(
            count(
                "refresh_token t JOIN login_session s ON s.id = t.session_id"
                    + " WHERE s.account_id = "
                    + account.id()))
        .isEqualTo(1);
  }

  @Test
  void shouldEndTheLoginOfTheCookie_whenSomebodyLogsInAgain() throws Exception {
    Account account = account(Role.CASHIER);
    Login old = signIn(account);
    Login elsewhere = signIn(account);

    Login.of(loginWithCookie(account(Role.MANAGER), PASSWORD, old.refreshToken()));

    assertSessionExpired(refresh(old.refreshToken()));
    assertThat(statusOfMe(old.accessToken())).isEqualTo(401);
    Login.of(refresh(elsewhere.refreshToken()));
  }

  @Test
  void shouldEndTheLogin_whenTheCookieSentAlongIsAlreadyUsed() throws Exception {
    Account account = account(Role.CASHIER);
    Login first = signIn(account);
    Login second = Login.of(refresh(first.refreshToken()));

    Login.of(loginWithCookie(account, PASSWORD, first.refreshToken()));

    assertSessionExpired(refresh(second.refreshToken()));
  }

  @Test
  void shouldEndNothing_whenThePasswordIsWrong() throws Exception {
    Account account = account(Role.CASHIER);
    Login old = signIn(account);

    MvcResult result = loginWithCookie(account, "wrong", old.refreshToken());

    assertThat(result.getResponse().getStatus()).isEqualTo(401);
    assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).isNull();
    assertThat(statusOfMe(old.accessToken())).isEqualTo(200);
    Login.of(refresh(old.refreshToken()));
  }

  @Test
  void shouldLogIn_whenTheCookieSentAlongIsUnknownOrExpired() throws Exception {
    Account account = account(Role.CASHIER);
    Login old = signIn(account);
    clock.advance(Duration.ofHours(13));

    Login.of(loginWithCookie(account, PASSWORD, old.refreshToken()));
    Login.of(loginWithCookie(account, PASSWORD, "unknown"));
  }

  private MvcResult loginWithCookie(Account account, String password, String refreshToken)
      throws Exception {
    String body =
        "{\"username\": \"%s\", \"password\": \"%s\"}".formatted(account.username(), password);
    return mvc.perform(loginRequest(body, ADDRESS).cookie(cookie(refreshToken))).andReturn();
  }

  private int count(String from) {
    return jdbc.queryForObject("SELECT COUNT(*) FROM " + from, Integer.class);
  }

  private MvcResult logout(String refreshToken) throws Exception {
    return mvc.perform(post("/api/v1/auth/logout").cookie(cookie(refreshToken))).andReturn();
  }

  private List<MvcResult> refreshTogether(String refreshToken) throws Exception {
    CyclicBarrier start = new CyclicBarrier(2);
    Callable<MvcResult> call =
        () -> {
          start.await();
          return refresh(refreshToken);
        };
    List<MvcResult> results = new ArrayList<>();
    try (var threads = Executors.newFixedThreadPool(2)) {
      for (var future : threads.invokeAll(List.of(call, call))) {
        results.add(future.get());
      }
    }
    return results;
  }

  private static void assertSessionExpired(MvcResult result) throws Exception {
    assertThat(result.getResponse().getStatus()).isEqualTo(401);
    assertThat(json(result).get("code").asString()).isEqualTo("SESSION_EXPIRED");
  }

  private static void assertCookieDeleted(MvcResult result) {
    assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE))
        .startsWith("breakpoint_refresh=;")
        .contains("Max-Age=0", "Path=/api/v1/auth");
  }
}
