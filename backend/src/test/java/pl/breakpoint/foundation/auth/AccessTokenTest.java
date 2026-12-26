package pl.breakpoint.foundation.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.PlainJWT;
import com.nimbusds.jwt.SignedJWT;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.Date;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.json.JsonCompareMode;
import pl.breakpoint.TestSecrets;

class AccessTokenTest extends AuthIntegrationTest {

  @Test
  void shouldReturnUnauthenticatedProblem_whenThereIsNoToken() throws Exception {
    mvc.perform(get("/api/v1/hello"))
        .andExpect(status().isUnauthorized())
        .andExpect(header().string(HttpHeaders.WWW_AUTHENTICATE, "Bearer"))
        .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(
            content()
                .json(
                    """
                    {"type": "about:blank", "title": "Unauthorized", "status": 401,
                     "detail": "Zaloguj się, aby kontynuować.", "instance": "/api/v1/hello",
                     "code": "UNAUTHENTICATED"}
                    """,
                    JsonCompareMode.STRICT));
  }

  @Test
  void shouldReturnUnauthenticated_whenUrlIsUnknownAndNobodyIsLoggedIn() throws Exception {
    mvc.perform(get("/api/v1/missing")).andExpect(status().isUnauthorized());
  }

  @Test
  void shouldNotPublishResourceMetadata_whenNobodyIsLoggedIn() throws Exception {
    mvc.perform(get("/.well-known/oauth-protected-resource"))
        .andExpect(status().isUnauthorized())
        .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
  }

  @Test
  void shouldNotCreateASession_whenRequestsAreMade() throws Exception {
    Login login = signIn(account(Role.CASHIER));

    var result = mvc.perform(me(login.accessToken())).andReturn();

    assertThat(result.getRequest().getSession(false)).isNull();
  }

  @Test
  void shouldReturnTheUser_whenMeIsAsked() throws Exception {
    Account account = account(Role.KITCHEN);
    Login login = signIn(account);

    mvc.perform(me(login.accessToken()))
        .andExpect(status().isOk())
        .andExpect(
            content()
                .json(
                    """
                    {"username": "%s", "firstName": "Anna", "lastName": "Nowak", "role": "KITCHEN",
                     "permissions": ["ORDER_VIEW", "ORDER_STATUS_CHANGE"]}
                    """
                        .formatted(account.username()),
                    JsonCompareMode.STRICT));
  }

  @Test
  void shouldAcceptForFifteenMinutesOnly_whenTimePasses() throws Exception {
    String token = signIn(account(Role.CASHIER)).accessToken();

    clock.advance(Duration.ofMinutes(14).plusSeconds(59));
    assertThat(statusOfMe(token)).isEqualTo(200);

    clock.advance(Duration.ofSeconds(2));
    assertThat(statusOfMe(token)).isEqualTo(401);
  }

  @Test
  void shouldAccept_whenAHandMadeTokenIsCorrect() throws Exception {
    Account account = account(Role.CASHIER);
    signIn(account);

    assertThat(statusOfMe(signed(claims(account).build(), JWSAlgorithm.HS256, key())))
        .isEqualTo(200);
  }

  @Test
  void shouldRefuse_whenTokenIsSignedWithAnotherKey() throws Exception {
    Account account = account(Role.CASHIER);
    signIn(account);
    String token = signed(claims(account).build(), JWSAlgorithm.HS256, TestSecrets.random(48));

    assertThat(statusOfMe(token)).isEqualTo(401);
  }

  @Test
  void shouldRefuse_whenAnotherAlgorithmIsUsedWithTheRightKey() throws Exception {
    Account account = account(Role.CASHIER);
    signIn(account);

    assertThat(statusOfMe(signed(claims(account).build(), JWSAlgorithm.HS384, key())))
        .isEqualTo(401);
  }

  @Test
  void shouldRefuse_whenTokenIsNotSigned() throws Exception {
    Account account = account(Role.CASHIER);
    signIn(account);

    assertThat(statusOfMe(new PlainJWT(claims(account).build()).serialize())).isEqualTo(401);
  }

  @Test
  void shouldRefuse_whenTheContentWasChanged() throws Exception {
    Account victim = account(Role.ADMIN);
    signIn(victim);
    String[] parts = signIn(account(Role.CASHIER)).accessToken().split("\\.");
    String forged =
        Base64.getUrlEncoder()
            .withoutPadding()
            .encodeToString(claims(victim).build().toString().getBytes(StandardCharsets.UTF_8));

    assertThat(statusOfMe(parts[0] + "." + forged + "." + parts[2])).isEqualTo(401);
  }

  @Test
  void shouldRefuse_whenIssuerExpiryOrSessionIsWrong() throws Exception {
    Account account = account(Role.CASHIER);
    signIn(account);

    for (JWTClaimsSet claims :
        new JWTClaimsSet[] {
          claims(account).issuer("somebody-else").build(),
          claims(account).expirationTime(null).build(),
          claims(account).claim("sid", null).build(),
          claims(account).claim("sid", "999999999").build(),
          claims(account).subject("999999999").build()
        }) {
      assertThat(statusOfMe(signed(claims, JWSAlgorithm.HS256, key()))).isEqualTo(401);
    }
  }

  @Test
  void shouldRefuseAtOnce_whenTheAccountIsDeactivated() throws Exception {
    Account account = account(Role.CASHIER);
    String token = signIn(account).accessToken();
    account.deactivate();
    accounts.save(account);

    assertThat(statusOfMe(token)).isEqualTo(401);
  }

  @Test
  void shouldUseTheCurrentRole_whenItWasChangedAfterLogin() throws Exception {
    Account account = account(Role.CASHIER);
    String token = signIn(account).accessToken();
    account.changeRole(Role.KITCHEN);
    accounts.save(account);

    var result = mvc.perform(me(token)).andReturn();

    assertThat(json(result).get("role").asString()).isEqualTo("KITCHEN");
  }

  private JWTClaimsSet.Builder claims(Account account) {
    Long session =
        jdbc.queryForObject(
            "SELECT MAX(id) FROM login_session WHERE account_id = ?", Long.class, account.id());
    return new JWTClaimsSet.Builder()
        .issuer("breakpoint")
        .subject(Long.toString(account.id()))
        .claim("sid", Long.toString(session))
        .issueTime(Date.from(clock.instant()))
        .expirationTime(Date.from(clock.instant().plus(Duration.ofMinutes(15))));
  }

  private static String key() {
    return TestSecrets.JWT_KEY;
  }

  private static String signed(JWTClaimsSet claims, JWSAlgorithm algorithm, String key)
      throws Exception {
    SignedJWT token = new SignedJWT(new JWSHeader(algorithm), claims);
    token.sign(new MACSigner(key.getBytes(StandardCharsets.UTF_8)));
    return token.serialize();
  }
}
