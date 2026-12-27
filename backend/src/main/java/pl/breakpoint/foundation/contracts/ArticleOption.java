package pl.breakpoint.foundation.contracts;

import java.util.Objects;
import pl.breakpoint.foundation.values.Money;

/** One choice of a group. In a result of {@link ArticleInfo#choose} it appears once per use. */
public record ArticleOption(long id, String name, Money priceChange, ProductPortion portion) {

  public ArticleOption {
    Checks.positive(id, "id");
    Objects.requireNonNull(name, "name");
    Objects.requireNonNull(priceChange, "priceChange");
    Objects.requireNonNull(portion, "portion");
  }
}
