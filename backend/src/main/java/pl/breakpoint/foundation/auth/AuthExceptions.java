package pl.breakpoint.foundation.auth;

import java.time.Duration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import pl.breakpoint.foundation.ApiException;

final class AuthExceptions {

  private AuthExceptions() {}

  static final class InvalidCredentials extends ApiException {
    InvalidCredentials() {
      super(
          HttpStatus.UNAUTHORIZED,
          "INVALID_CREDENTIALS",
          "Nieprawidłowa nazwa użytkownika lub hasło.");
    }
  }

  static final class TooManyAttempts extends ApiException {
    TooManyAttempts(Duration wait) {
      super(
          HttpStatus.TOO_MANY_REQUESTS,
          "TOO_MANY_ATTEMPTS",
          "Zbyt wiele nieudanych prób logowania. Spróbuj ponownie za kilka minut.",
          retryAfter(wait));
    }

    private static HttpHeaders retryAfter(Duration wait) {
      HttpHeaders headers = new HttpHeaders();
      // Rounded up: a client that waits this long must not be refused again.
      headers.set(HttpHeaders.RETRY_AFTER, Long.toString(wait.plusNanos(999_999_999).toSeconds()));
      return headers;
    }
  }

  static final class SessionExpired extends ApiException {
    SessionExpired(HttpHeaders headers) {
      super(
          HttpStatus.UNAUTHORIZED,
          "SESSION_EXPIRED",
          "Sesja wygasła. Zaloguj się ponownie.",
          headers);
    }
  }
}
