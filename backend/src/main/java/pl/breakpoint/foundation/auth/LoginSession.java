package pl.breakpoint.foundation.auth;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import pl.breakpoint.foundation.BaseEntity;

/** One login: every refresh token rotated from it belongs to it. */
@Entity
@Table(name = "login_session")
class LoginSession extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "account_id")
  private Account account;

  private Instant expiresAt;
  private Instant endedAt;

  protected LoginSession() {}

  LoginSession(Account account, Instant expiresAt) {
    this.account = account;
    this.expiresAt = expiresAt;
  }

  boolean isOpen(Instant now) {
    return endedAt == null && now.isBefore(expiresAt) && account.active();
  }

  Account account() {
    return account;
  }

  Instant expiresAt() {
    return expiresAt;
  }
}
