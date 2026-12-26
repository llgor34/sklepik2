package pl.breakpoint.foundation.auth;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import pl.breakpoint.foundation.BaseEntity;

/** Only the hash of the token is kept. Used tokens stay, so that a second use is noticed. */
@Entity
@Table(name = "refresh_token")
class RefreshToken extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "session_id")
  private LoginSession session;

  private String tokenHash;
  private Instant usedAt;

  protected RefreshToken() {}

  RefreshToken(LoginSession session, String tokenHash) {
    this.session = session;
    this.tokenHash = tokenHash;
  }

  LoginSession session() {
    return session;
  }

  Instant usedAt() {
    return usedAt;
  }
}
