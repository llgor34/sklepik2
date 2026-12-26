package pl.breakpoint.foundation.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

record LoginRequest(
    @NotBlank(message = "Pole jest wymagane.") @Size(max = 50, message = "Najwyżej 50 znaków.")
        String username,
    @NotEmpty(message = "Pole jest wymagane.")
        @MaxUtf8Bytes(value = PasswordRules.MAX_BYTES, message = "Hasło jest za długie.")
        String password) {

  @Override
  public String toString() {
    return "LoginRequest[]";
  }
}
