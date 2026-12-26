package pl.breakpoint.foundation.auth;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

  Optional<RefreshToken> findByTokenHash(String tokenHash);

  /** Returns 0 when somebody else has used the token in the meantime. */
  @Modifying
  @Query(
      """
      update RefreshToken t set t.usedAt = :now, t.updatedAt = :now, t.version = t.version + 1
      where t.id = :id and t.usedAt is null
      """)
  int markUsed(long id, Instant now);
}
