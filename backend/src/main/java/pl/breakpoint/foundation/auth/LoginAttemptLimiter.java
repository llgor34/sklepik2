package pl.breakpoint.foundation.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * Five wrong passwords for one username from one address within five minutes block that pair for
 * five minutes. Kept in memory: a restart forgets it.
 */
@Component
class LoginAttemptLimiter {

  static final int MAX_ATTEMPTS = 5;
  static final Duration WINDOW = Duration.ofMinutes(5);
  static final Duration BLOCK = Duration.ofMinutes(5);
  private static final int MAX_TRACKED = 10_000;

  private final Clock clock;
  private final Map<Key, Attempts> tracked;

  @Autowired
  LoginAttemptLimiter(Clock clock) {
    this(clock, MAX_TRACKED);
  }

  LoginAttemptLimiter(Clock clock, int capacity) {
    this.clock = clock;
    // Ordered by last use, so the pair that has been quiet longest is forgotten first.
    this.tracked =
        new LinkedHashMap<>(16, 0.75f, true) {
          @Override
          protected boolean removeEldestEntry(Map.Entry<Key, Attempts> eldest) {
            return size() > capacity;
          }
        };
  }

  /**
   * Counts an attempt before the password is checked, so that parallel requests cannot all get
   * through. A correct password then clears the count.
   *
   * @return how long to wait, or empty when the attempt may go on
   */
  synchronized Optional<Duration> tryAcquire(String username, String address) {
    Instant now = clock.instant();
    Attempts attempts = tracked.computeIfAbsent(new Key(username, address), key -> new Attempts());
    if (attempts.blockedUntil != null && now.isBefore(attempts.blockedUntil)) {
      return Optional.of(Duration.between(now, attempts.blockedUntil));
    }
    attempts.add(now);
    return Optional.empty();
  }

  synchronized void clear(String username, String address) {
    tracked.remove(new Key(username, address));
  }

  synchronized int trackedCount() {
    return tracked.size();
  }

  private record Key(String username, String address) {}

  private static final class Attempts {

    private final Deque<Instant> times = new ArrayDeque<>();
    private Instant blockedUntil;

    void add(Instant now) {
      times.removeIf(time -> !time.isAfter(now.minus(WINDOW)));
      times.addLast(now);
      if (times.size() >= MAX_ATTEMPTS) {
        blockedUntil = now.plus(BLOCK);
        times.clear();
      }
    }
  }
}
