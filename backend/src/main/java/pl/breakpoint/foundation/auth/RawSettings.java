package pl.breakpoint.foundation.auth;

import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.PropertySource;

/**
 * Secrets exactly as they were given. The environment itself (and so {@code @Value}) would evaluate
 * {@code ${...}} and {@code #{...}} inside them, change them silently and quote them in errors.
 */
final class RawSettings {

  // Spring Boot's view of all the other sources, not a source of its own.
  private static final String WRAPPER = "configurationProperties";

  private RawSettings() {}

  /** The value of the first source that has it, or an empty text. */
  static String get(ConfigurableEnvironment environment, String name) {
    for (PropertySource<?> source : environment.getPropertySources()) {
      Object value = WRAPPER.equals(source.getName()) ? null : source.getProperty(name);
      if (value != null) {
        return value.toString();
      }
    }
    return "";
  }
}
