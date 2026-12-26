package pl.breakpoint;

import java.security.SecureRandom;
import java.util.Base64;
import org.springframework.test.context.DynamicPropertyRegistry;

/** Invented key and first-Admin data, new on every run, so that none is written down. */
public final class TestSecrets {

  public static final String JWT_KEY = random(48);
  public static final String ADMIN_USERNAME = "first.admin";
  public static final String ADMIN_PASSWORD = random(18);

  private TestSecrets() {}

  public static void register(DynamicPropertyRegistry registry) {
    registry.add("BREAKPOINT_JWT_KEY", () -> JWT_KEY);
    registry.add("BREAKPOINT_ADMIN_USERNAME", () -> ADMIN_USERNAME);
    registry.add("BREAKPOINT_ADMIN_PASSWORD", () -> ADMIN_PASSWORD);
  }

  public static String random(int bytes) {
    byte[] value = new byte[bytes];
    new SecureRandom().nextBytes(value);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(value);
  }
}
