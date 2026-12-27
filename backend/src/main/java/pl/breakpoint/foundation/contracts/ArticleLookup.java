package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Optional;

/** Implemented by catalog (A). */
public interface ArticleLookup {

  Optional<ArticleInfo> findByCode(String code);

  /** Articles whose name contains the text, ignoring case. */
  List<ArticleInfo> findByName(String text);

  /**
   * @throws ItemNotFoundException for an unknown id
   * @throws InvalidOptionsException when the options do not fit the article
   */
  PricedItem price(ChosenItem chosen);
}
