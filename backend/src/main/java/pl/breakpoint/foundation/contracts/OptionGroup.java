package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Objects;

/** For example "Sauce: min 0, max 2, repeats allowed". */
public record OptionGroup(long id, String name, OptionRule rule, List<ArticleOption> options) {

  public OptionGroup {
    Checks.positive(id, "id");
    Objects.requireNonNull(name, "name");
    Objects.requireNonNull(rule, "rule");
    options = List.copyOf(options);
  }
}
