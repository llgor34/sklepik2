package pl.breakpoint.foundation.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.env.SystemEnvironmentPropertySource;

class RawSettingsTest {

  private static final String NAME = "BREAKPOINT_JWT_KEY";

  private final StandardEnvironment environment = new StandardEnvironment();

  @Test
  void shouldReadTheEnvironmentVariable_whenAskedWithDotsOrInLowerCase() {
    environment
        .getPropertySources()
        .addFirst(new SystemEnvironmentPropertySource("variables", Map.of(NAME, "a ${b}")));

    assertThat(RawSettings.get(environment, "breakpoint.jwt.key")).isEqualTo("a ${b}");
    assertThat(RawSettings.get(environment, NAME)).isEqualTo("a ${b}");
  }

  @Test
  void shouldTakeTheFirstSource_whenSeveralHaveTheName() {
    environment.getPropertySources().addFirst(source("second", "#{2}"));
    environment.getPropertySources().addFirst(source("first", "#{1}"));

    assertThat(RawSettings.get(environment, NAME)).isEqualTo("#{1}");
  }

  @Test
  void shouldGiveAnEmptyText_whenNoSourceHasTheName() {
    assertThat(RawSettings.get(environment, "BREAKPOINT_NOT_THERE")).isEmpty();
  }

  private static MapPropertySource source(String name, String value) {
    return new MapPropertySource(name, Map.of(NAME, value));
  }
}
