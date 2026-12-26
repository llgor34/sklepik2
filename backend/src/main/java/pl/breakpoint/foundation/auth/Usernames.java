package pl.breakpoint.foundation.auth;

import java.util.Locale;

final class Usernames {

  private Usernames() {}

  /**
   * The one form in which usernames are compared. The database collation also treats invisible
   * characters as equal, which would give one account unlimited attempt-limiter keys.
   */
  static String normalise(String username) {
    return username.strip().toLowerCase(Locale.ROOT);
  }
}
