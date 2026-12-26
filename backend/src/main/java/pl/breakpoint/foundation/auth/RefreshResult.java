package pl.breakpoint.foundation.auth;

/**
 * A refusal is a result and not an exception, so that ending a stolen login is committed.
 *
 * @param tokens set only when the token was accepted
 * @param keepCookie true when another request has just rotated the token and has the new one
 */
record RefreshResult(SessionTokens tokens, boolean keepCookie) {

  static RefreshResult rotated(SessionTokens tokens) {
    return new RefreshResult(tokens, true);
  }

  static RefreshResult justUsed() {
    return new RefreshResult(null, true);
  }

  static RefreshResult over() {
    return new RefreshResult(null, false);
  }
}
