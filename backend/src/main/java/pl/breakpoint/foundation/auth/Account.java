package pl.breakpoint.foundation.auth;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import pl.breakpoint.foundation.BaseEntity;

@Entity
@Table(name = "account")
class Account extends BaseEntity {

  private String username;
  private String firstName;
  private String lastName;
  private String passwordHash;

  @Enumerated(EnumType.STRING)
  @JdbcTypeCode(SqlTypes.VARCHAR)
  private Role role;

  private boolean active;

  protected Account() {}

  Account(String username, PersonName name, String passwordHash, Role role) {
    this.username = username;
    this.firstName = name.first();
    this.lastName = name.last();
    this.passwordHash = passwordHash;
    this.role = role;
    this.active = true;
  }

  void deactivate() {
    active = false;
  }

  void changeRole(Role newRole) {
    role = newRole;
  }

  String username() {
    return username;
  }

  String firstName() {
    return firstName;
  }

  String lastName() {
    return lastName;
  }

  String passwordHash() {
    return passwordHash;
  }

  Role role() {
    return role;
  }

  boolean active() {
    return active;
  }

  record PersonName(String first, String last) {}
}
