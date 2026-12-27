package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Objects;
import pl.breakpoint.foundation.values.Money;

/** An article with the options a customer may choose. */
public record ArticleInfo(
    ItemDetails item, String code, Money price, List<OptionGroup> optionGroups) {

  public ArticleInfo {
    Objects.requireNonNull(item, "item");
    Objects.requireNonNull(code, "code");
    Objects.requireNonNull(price, "price");
    optionGroups = List.copyOf(optionGroups);
  }

  /**
   * Checks the choice against every option group and returns the chosen options in the order of the
   * groups.
   *
   * @throws InvalidOptionsException for an unknown, repeated, missing or surplus option
   */
  public List<ArticleOption> choose(List<ChosenOption> chosen) {
    return OptionRules.choose(optionGroups, chosen);
  }
}
