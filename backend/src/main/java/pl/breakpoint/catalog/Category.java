package pl.breakpoint.catalog;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import pl.breakpoint.foundation.BaseEntity;

@Entity
@Table(name = "catalog_category")
class Category extends BaseEntity {

  private String name;

  protected Category() {}

  Category(String name) {
    this.name = name;
  }

  String name() {
    return name;
  }
}
