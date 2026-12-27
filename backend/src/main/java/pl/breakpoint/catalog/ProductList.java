package pl.breakpoint.catalog;

import java.util.Map;
import pl.breakpoint.foundation.lists.Filters;
import pl.breakpoint.foundation.lists.ListDefinition;
import pl.breakpoint.foundation.values.Unit;

/** What the list of products can be sorted and filtered by. */
final class ProductList {

  static final ListDefinition<Product> DEFINITION =
      new ListDefinition<>(
          Map.of(
              "name", "name",
              "code", "code",
              "category", "category.name",
              "price", "price",
              "stock", "stock"),
          "name",
          Map.of(
              "search", Filters.contains("name", "code"),
              "categoryId", Filters.id("category.id"),
              "unit", Filters.oneOf("unit", Unit.class),
              "active", Filters.flag("active")));

  private ProductList() {}
}
