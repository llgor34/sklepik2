package pl.breakpoint.foundation.contracts;

import java.util.Objects;

/** What something that can be sold is called. */
public record ItemDetails(ItemKind kind, long id, String name, String category) {

  public ItemDetails {
    Objects.requireNonNull(kind, "kind");
    Checks.positive(id, "id");
    Objects.requireNonNull(name, "name");
    Objects.requireNonNull(category, "category");
  }
}
