package pl.breakpoint.foundation.auth;

import java.nio.charset.StandardCharsets;

final class PasswordRules {

  /** BCrypt reads no further. */
  static final int MAX_BYTES = 72;

  static final int MIN_LENGTH = 12;

  private PasswordRules() {}

  static int utf8Bytes(String password) {
    return password.getBytes(StandardCharsets.UTF_8).length;
  }
}
