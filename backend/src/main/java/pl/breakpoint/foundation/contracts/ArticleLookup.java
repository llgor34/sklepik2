package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Optional;

/**
 * Implemented by catalog (A). Codes are unique across products and articles; products are searched
 * first. Only {@link #findById} knows inactive items; the other methods return and price active
 * ones only.
 */
public interface ArticleLookup {

  /** Also an inactive one, so that older sales can still be shown. */
  Optional<ArticleInfo> findById(long id);

  Optional<ArticleInfo> findByCode(String code);

  /** Articles whose name contains the text, ignoring case. */
  List<ArticleInfo> findByName(String text);

  /**
   * @throws ItemNotFoundException for an unknown id
   * @throws InvalidOptionsException when the options do not fit the article
   */
  PricedItem price(ChosenItem chosen);
}
