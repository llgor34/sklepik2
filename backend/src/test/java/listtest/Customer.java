package listtest;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;

/** For {@link FiltersTest} only; outside {@code pl.breakpoint}, so no application scans it. */
@Entity(name = "FiltersTestCustomer")
class Customer {

  @Id long id;
  String name;
}
