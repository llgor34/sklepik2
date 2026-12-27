package listtest;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;

/** A row whose association may be empty, like a sale without a customer. */
@Entity(name = "FiltersTestSale")
class Sale {

  @Id long id;
  String note;

  @ManyToOne Customer customer;
}
