package pl.breakpoint.foundation.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class LoginAttemptLimiterTest {

  private final MutableClock clock = new MutableClock(Instant.parse("2026-01-15T08:00:00Z"));
  private final LoginAttemptLimiter limiter = new LoginAttemptLimiter(clock, 3);

  @Test
  void shouldNotBlock_whenTheFifthAttemptComesAfterTheWindow() {
    attempts("anna", 4);

    clock.advance(Duration.ofMinutes(5));
    attempts("anna", 4);

    assertThat(limiter.tryAcquire("anna", "a")).isEmpty();
  }

  @Test
  void shouldBlock_whenFiveAttemptsFallInsideTheWindow() {
    attempts("anna", 4);
    clock.advance(Duration.ofMinutes(5).minusSeconds(1));
    attempts("anna", 1);

    assertThat(limiter.tryAcquire("anna", "a")).contains(Duration.ofMinutes(5));
  }

  @Test
  void shouldNotProlongTheBlock_whenAttemptsGoOn() {
    attempts("anna", 5);
    clock.advance(Duration.ofMinutes(4));

    assertThat(limiter.tryAcquire("anna", "a")).contains(Duration.ofMinutes(1));
    clock.advance(Duration.ofMinutes(1));
    assertThat(limiter.tryAcquire("anna", "a")).isEmpty();
  }

  @Test
  void shouldForgetTheLongestQuietPair_whenTheMemoryLimitIsReached() {
    for (int i = 0; i < 10; i++) {
      attempts("user" + i, 1);
    }

    assertThat(limiter.trackedCount()).isEqualTo(3);
  }

  private void attempts(String username, int count) {
    for (int i = 0; i < count; i++) {
      assertThat(limiter.tryAcquire(username, "a")).isEmpty();
    }
  }
}
