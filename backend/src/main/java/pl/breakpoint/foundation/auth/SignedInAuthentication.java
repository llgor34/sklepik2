package pl.breakpoint.foundation.auth;

import java.util.List;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

class SignedInAuthentication extends AbstractAuthenticationToken {

  private final transient SignedInUser user;

  SignedInAuthentication(SignedInUser user) {
    super(
        user.response().permissions().stream()
            .map(permission -> new SimpleGrantedAuthority(permission.name()))
            .toList());
    this.user = user;
    setAuthenticated(true);
  }

  @Override
  public Object getCredentials() {
    return List.of();
  }

  @Override
  public Object getPrincipal() {
    return user;
  }

  @Override
  public String getName() {
    return Long.toString(user.accountId());
  }

  @Override
  public boolean equals(Object other) {
    return this == other;
  }

  @Override
  public int hashCode() {
    return System.identityHashCode(this);
  }
}
