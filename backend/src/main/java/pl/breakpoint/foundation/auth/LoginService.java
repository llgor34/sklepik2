package pl.breakpoint.foundation.auth;

import java.util.Optional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
class LoginService {

  private final AccountRepository accounts;
  private final PasswordEncoder passwords;
  private final LoginAttemptLimiter limiter;
  private final Sessions sessions;
  // Checked when there is no such account, so that the answer takes as long.
  private final String dummyHash;

  LoginService(
      AccountRepository accounts,
      PasswordEncoder passwords,
      LoginAttemptLimiter limiter,
      Sessions sessions) {
    this.accounts = accounts;
    this.passwords = passwords;
    this.limiter = limiter;
    this.sessions = sessions;
    this.dummyHash = passwords.encode(SecretTokens.random());
  }

  /**
   * @param previousToken the refresh token the client still holds, or null. A correct password ends
   *     its login, so that no older login stays open in that browser.
   */
  SessionTokens login(String username, String password, String address, String previousToken) {
    String name = Usernames.normalise(username);
    limiter
        .tryAcquire(name, address)
        .ifPresent(wait -> {
          throw new AuthExceptions.TooManyAttempts(wait);
        });
    Account account = check(name, password).orElseThrow(AuthExceptions.InvalidCredentials::new);
    limiter.clear(name, address);
    // Separate transactions, so no locks are held from one step to the next.
    if (previousToken != null) {
      sessions.end(previousToken);
    }
    sessions.deleteExpired();
    return sessions.open(account);
  }

  private Optional<Account> check(String name, String password) {
    Optional<Account> found =
        accounts
            .findByUsername(name)
            .filter(account -> Usernames.normalise(account.username()).equals(name));
    String hash = found.map(Account::passwordHash).orElse(dummyHash);
    boolean matches = passwords.matches(password, hash);
    return found.filter(account -> matches && account.active());
  }
}
