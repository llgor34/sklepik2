package pl.breakpoint;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

// The default in-memory user with a generated password must not exist.
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class BreakPointApplication {

  public static void main(String[] args) {
    SpringApplication.run(BreakPointApplication.class, args);
  }
}
