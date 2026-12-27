package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Optional;

/**
 * Implemented by catalog (A). Codes are unique across products and articles; products are searched
 * first. Only {@link #findById} knows inactive items; the other methods return and price active
 * ones only.
 */
public interface ProductLookup {

  /** Also an inactive one, so that older sales can still be shown. */
  Optional<ProductInfo> findById(long id);

  Optional<ProductInfo> findByCode(String code);

  /** Products whose name contains the text, ignoring case. */
  List<ProductInfo> findByName(String text);

  /**
   * @throws ItemNotFoundException for an unknown id
   * @throws InvalidOptionsException when options are given, because a product has none
   * @throws ProductNotSellableException for a product in grams or millilitres
   */
  PricedItem price(ChosenItem chosen);
}
