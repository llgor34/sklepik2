package pl.breakpoint.foundation.auth;

record TokenResponse(String accessToken, long expiresIn, UserResponse user) {

  @Override
  public String toString() {
    return "TokenResponse[expiresIn=" + expiresIn + "]";
  }
}
