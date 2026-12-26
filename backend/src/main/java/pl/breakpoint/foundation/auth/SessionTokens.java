package pl.breakpoint.foundation.auth;

import java.time.Instant;

/** A new refresh token of a login, with what the answer to the client needs. */
record SessionTokens(Account account, long sessionId, String refreshToken, Instant expiresAt) {

  @Override
  public String toString() {
    return "SessionTokens[sessionId=" + sessionId + "]";
  }
}
