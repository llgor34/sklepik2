package pl.breakpoint.foundation.auth;

import java.util.List;
import pl.breakpoint.foundation.Permission;

record UserResponse(
    String username, String firstName, String lastName, Role role, List<Permission> permissions) {

  static UserResponse of(Account account) {
    return new UserResponse(
        account.username(),
        account.firstName(),
        account.lastName(),
        account.role(),
        List.copyOf(account.role().permissions()));
  }

  @Override
  public String toString() {
    return "UserResponse[role=" + role + "]";
  }
}
