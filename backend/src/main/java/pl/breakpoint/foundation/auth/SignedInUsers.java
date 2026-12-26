package pl.breakpoint.foundation.auth;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.stereotype.Service;

/** Turns a checked token into the user, only while the login is open and the account active. */
@Service
class SignedInUsers {

  private final LoginSessionRepository sessions;

  SignedInUsers(LoginSessionRepository sessions) {
    this.sessions = sessions;
  }

  SignedInAuthentication authenticate(Jwt token) {
    long accountId = number(token.getSubject());
    long sessionId = number(token.getClaimAsString(AccessTokens.SESSION_CLAIM));
    Account account =
        sessions
            .findSignedIn(sessionId, accountId)
            .orElseThrow(() -> new InvalidBearerTokenException("The login is over"));
    return new SignedInAuthentication(
        new SignedInUser(accountId, sessionId, UserResponse.of(account)));
  }

  private static long number(String claim) {
    try {
      return Long.parseLong(claim);
    } catch (NumberFormatException e) {
      throw new InvalidBearerTokenException("A claim is missing", e);
    }
  }
}
