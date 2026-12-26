package testfixtures.duplicate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Test-only table with a unique column. Outside pl.breakpoint, so the application never scans it.
 */
@Entity
@Table(name = "test_unique_row")
public class UniqueRow {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(unique = true, nullable = false)
  private String contact;

  protected UniqueRow() {}

  public UniqueRow(String contact) {
    this.contact = contact;
  }
}
