package pl.breakpoint.foundation.auth;

import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Creates the first Admin while the application starts, before it takes requests, and only when
 * there is no account at all.
 */
@Component
class FirstAdmin implements SmartInitializingSingleton {

  private static final int MAX_USERNAME = 50;

  private final AccountRepository accounts;
  private final PasswordEncoder passwords;
  private final String username;
  private final String password;

  FirstAdmin(
      AccountRepository accounts, PasswordEncoder passwords, ConfigurableEnvironment environment) {
    this.accounts = accounts;
    this.passwords = passwords;
    this.username = RawSettings.get(environment, "BREAKPOINT_ADMIN_USERNAME").strip();
    this.password = RawSettings.get(environment, "BREAKPOINT_ADMIN_PASSWORD");
  }

  @Override
  public void afterSingletonsInstantiated() {
    if (accounts.count() > 0) {
      return;
    }
    require(
        !username.isEmpty() && !password.isEmpty(),
        "There is no account yet: set BREAKPOINT_ADMIN_USERNAME and BREAKPOINT_ADMIN_PASSWORD.");
    require(
        username.length() <= MAX_USERNAME,
        "BREAKPOINT_ADMIN_USERNAME may have at most " + MAX_USERNAME + " characters.");
    require(
        password.length() >= PasswordRules.MIN_LENGTH
            && PasswordRules.utf8Bytes(password) <= PasswordRules.MAX_BYTES,
        "BREAKPOINT_ADMIN_PASSWORD needs at least "
            + PasswordRules.MIN_LENGTH
            + " characters and at most "
            + PasswordRules.MAX_BYTES
            + " bytes.");
    accounts.save(
        new Account(
            username,
            new Account.PersonName("Administrator", "Systemu"),
            passwords.encode(password),
            Role.ADMIN));
  }

  private static void require(boolean condition, String message) {
    if (!condition) {
      throw new IllegalStateException(message);
    }
  }
}
