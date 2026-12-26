package pl.breakpoint.foundation.auth;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface LoginSessionRepository extends JpaRepository<LoginSession, Long> {

  @Query(
      """
      select a from LoginSession s join s.account a
      where s.id = :sessionId and a.id = :accountId and s.endedAt is null and a.active = true
      """)
  Optional<Account> findSignedIn(long sessionId, long accountId);

  @Modifying
  @Query(
      """
      update LoginSession s set s.endedAt = :now, s.updatedAt = :now, s.version = s.version + 1
      where s.id = :sessionId and s.endedAt is null
      """)
  void end(long sessionId, Instant now);

  @Modifying
  @Query("delete from LoginSession s where s.expiresAt < :limit")
  void deleteExpiredBefore(Instant limit);
}
