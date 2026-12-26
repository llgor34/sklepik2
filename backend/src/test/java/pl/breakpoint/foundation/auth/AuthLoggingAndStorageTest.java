package pl.breakpoint.foundation.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.time.Duration;
import java.util.TimeZone;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import pl.breakpoint.TestSecrets;

@ExtendWith(OutputCaptureExtension.class)
class AuthLoggingAndStorageTest extends AuthIntegrationTest {

  @Test
  void shouldLogNoPasswordTokenOrUsername_whenTheWholeLoginIsUsed(CapturedOutput output)
      throws Exception {
    Account account = account(Role.CASHIER);
    String wrong = TestSecrets.random(18);
    login(account.username(), wrong);
    Login first = signIn(account);
    Login second = Login.of(refresh(first.refreshToken()));
    statusOfMe(second.accessToken());
    statusOfMe(second.accessToken() + "x");
    clock.advance(Duration.ofSeconds(11));
    refresh(first.refreshToken());
    mvc.perform(post("/api/v1/auth/logout").cookie(cookie(second.refreshToken())));
    for (int i = 0; i < 6; i++) {
      login(account.username(), wrong);
    }

    assertThat(output)
        .doesNotContain(
            account.username(),
            wrong,
            PASSWORD,
            TestSecrets.ADMIN_PASSWORD,
            TestSecrets.JWT_KEY,
            first.refreshToken(),
            second.refreshToken(),
            first.accessToken(),
            second.accessToken())
        .doesNotContain("Using generated security password");
  }

  @Test
  void shouldHideSecrets_whenRecordsArePrinted() {
    UserResponse user = new UserResponse("anna", "Anna", "Nowak", Role.ADMIN, java.util.List.of());

    assertThat(
            ""
                + new LoginRequest("anna", "hidden-value")
                + user
                + new TokenResponse("hidden-value", 900, user)
                + new SessionTokens(null, 1, "hidden-value", START)
                + new SignedInUser(1, 2, user))
        .doesNotContain("hidden-value", "anna", "Anna", "Nowak");
  }

  @Test
  void shouldStoreUtcWithMicroseconds_whenTheMachineIsOnWarsawTime() {
    TimeZone before = TimeZone.getDefault();
    TimeZone.setDefault(TimeZone.getTimeZone("Europe/Warsaw"));
    try {
      Account account = account(Role.CASHIER);

      assertThat(stored("created_at", account)).isEqualTo("2026-01-15 08:00:00.123456");
      assertThat(accounts.findById(account.id()).orElseThrow().createdAt()).isEqualTo(START);
    } finally {
      TimeZone.setDefault(before);
    }
  }

  @Test
  void shouldMoveOnlyTheUpdateTime_whenAnAccountIsChanged() {
    Account account = account(Role.CASHIER);
    clock.advance(Duration.ofHours(1));
    account.deactivate();

    accounts.save(account);

    assertThat(stored("created_at", account)).isEqualTo("2026-01-15 08:00:00.123456");
    assertThat(stored("updated_at", account)).isEqualTo("2026-01-15 09:00:00.123456");
  }

  private String stored(String column, Account account) {
    return jdbc.queryForObject(
        "SELECT DATE_FORMAT(" + column + ", '%Y-%m-%d %H:%i:%s.%f') FROM account WHERE id = ?",
        String.class,
        account.id());
  }
}
