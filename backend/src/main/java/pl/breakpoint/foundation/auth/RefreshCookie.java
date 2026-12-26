package pl.breakpoint.foundation.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

@Component
class RefreshCookie {

  static final String NAME = "breakpoint_refresh";
  private static final String PATH = "/api/v1/auth";

  private final Clock clock;
  private final boolean secure;

  RefreshCookie(Clock clock, @Value("${breakpoint.auth.secure-cookie:true}") boolean secure) {
    this.clock = clock;
    this.secure = secure;
  }

  String set(String token, Instant expiresAt) {
    return cookie(token, Duration.between(clock.instant(), expiresAt)).toString();
  }

  String delete() {
    return cookie("", Duration.ZERO).toString();
  }

  HttpHeaders deletion() {
    HttpHeaders headers = new HttpHeaders();
    headers.set(HttpHeaders.SET_COOKIE, delete());
    return headers;
  }

  private ResponseCookie cookie(String value, Duration maxAge) {
    return ResponseCookie.from(NAME, value)
        .httpOnly(true)
        .secure(secure)
        .sameSite("Strict")
        .path(PATH)
        .maxAge(maxAge)
        .build();
  }
}
