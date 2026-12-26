package pl.breakpoint.foundation.auth;

/** The principal of a request, read from the database for that request. */
record SignedInUser(long accountId, long sessionId, UserResponse response) {

  @Override
  public String toString() {
    return "SignedInUser[accountId=" + accountId + "]";
  }
}
