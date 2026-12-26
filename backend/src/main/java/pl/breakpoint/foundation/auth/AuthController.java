package pl.breakpoint.foundation.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pl.breakpoint.foundation.AnyLoggedInUser;
import pl.breakpoint.foundation.PublicEndpoint;

@RestController
@RequestMapping(AuthController.PATH)
class AuthController {

  static final String PATH = "/api/v1/auth";

  private final LoginService logins;
  private final Sessions sessions;
  private final AccessTokens accessTokens;
  private final RefreshCookie cookie;

  AuthController(
      LoginService logins, Sessions sessions, AccessTokens accessTokens, RefreshCookie cookie) {
    this.logins = logins;
    this.sessions = sessions;
    this.accessTokens = accessTokens;
    this.cookie = cookie;
  }

  @PublicEndpoint
  @PostMapping("/login")
  ResponseEntity<TokenResponse> login(
      @Valid @RequestBody LoginRequest login,
      @CookieValue(name = RefreshCookie.NAME, required = false) String previousToken,
      HttpServletRequest request) {
    return answer(
        logins.login(login.username(), login.password(), request.getRemoteAddr(), previousToken));
  }

  @PublicEndpoint
  @PostMapping("/refresh")
  ResponseEntity<TokenResponse> refresh(
      @CookieValue(name = RefreshCookie.NAME, required = false) String token) {
    RefreshResult result = token == null ? RefreshResult.over() : sessions.rotate(token);
    if (result.tokens() == null) {
      throw new AuthExceptions.SessionExpired(
          result.keepCookie() ? new HttpHeaders() : cookie.deletion());
    }
    return answer(result.tokens());
  }

  @PublicEndpoint
  @PostMapping("/logout")
  ResponseEntity<Void> logout(
      @CookieValue(name = RefreshCookie.NAME, required = false) String token) {
    if (token != null) {
      sessions.end(token);
    }
    return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie.delete()).build();
  }

  @AnyLoggedInUser
  @GetMapping("/me")
  UserResponse me(@AuthenticationPrincipal SignedInUser user) {
    return user.response();
  }

  private ResponseEntity<TokenResponse> answer(SessionTokens tokens) {
    Account account = tokens.account();
    TokenResponse body =
        new TokenResponse(
            accessTokens.issue(account.id(), tokens.sessionId()),
            AccessTokens.LIFETIME.toSeconds(),
            UserResponse.of(account));
    return ResponseEntity.ok()
        .header(HttpHeaders.SET_COOKIE, cookie.set(tokens.refreshToken(), tokens.expiresAt()))
        .body(body);
  }
}
