package pl.breakpoint.foundation.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Logins and their refresh tokens. Read committed: MariaDB would otherwise answer the loser of two
 * simultaneous refreshes with an error instead of "no row updated".
 */
@Service
@Transactional(isolation = Isolation.READ_COMMITTED)
class Sessions {

  static final Duration LIFETIME = Duration.ofHours(12);
  static final Duration REUSE_GRACE = Duration.ofSeconds(10);

  private final LoginSessionRepository sessions;
  private final RefreshTokenRepository tokens;
  private final Clock clock;

  Sessions(LoginSessionRepository sessions, RefreshTokenRepository tokens, Clock clock) {
    this.sessions = sessions;
    this.tokens = tokens;
    this.clock = clock;
  }

  SessionTokens open(Account account) {
    Instant expiresAt = now().plus(LIFETIME);
    return issue(sessions.save(new LoginSession(account, expiresAt)));
  }

  RefreshResult rotate(String refreshToken) {
    RefreshToken token = tokens.findByTokenHash(SecretTokens.hash(refreshToken)).orElse(null);
    if (token == null) {
      return RefreshResult.over();
    }
    Instant now = now();
    if (token.usedAt() != null) {
      return reused(token, now);
    }
    if (!token.session().isOpen(now)) {
      return RefreshResult.over();
    }
    if (tokens.markUsed(token.id(), now) == 0) {
      return RefreshResult.justUsed();
    }
    return RefreshResult.rotated(issue(token.session()));
  }

  void end(String refreshToken) {
    tokens
        .findByTokenHash(SecretTokens.hash(refreshToken))
        .ifPresent(token -> sessions.end(token.session().id(), now()));
  }

  /**
   * Removes logins that are over. They stay one access token lifetime longer, so that a token
   * issued just before the end keeps working for as long as it says.
   */
  void deleteExpired() {
    sessions.deleteExpiredBefore(now().minus(AccessTokens.LIFETIME));
  }

  private RefreshResult reused(RefreshToken token, Instant now) {
    if (Duration.between(token.usedAt(), now).compareTo(REUSE_GRACE) <= 0) {
      return RefreshResult.justUsed();
    }
    sessions.end(token.session().id(), now);
    return RefreshResult.over();
  }

  private SessionTokens issue(LoginSession session) {
    String refreshToken = SecretTokens.random();
    tokens.save(new RefreshToken(session, SecretTokens.hash(refreshToken)));
    return new SessionTokens(session.account(), session.id(), refreshToken, session.expiresAt());
  }

  private Instant now() {
    return clock.instant().truncatedTo(ChronoUnit.MICROS);
  }
}
