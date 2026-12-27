package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Optional;

/** Implemented by catalog (A). */
public interface ProductLookup {

  Optional<ProductInfo> findByCode(String code);

  /** Products whose name contains the text, ignoring case. */
  List<ProductInfo> findByName(String text);

  /**
   * @throws ItemNotFoundException for an unknown id
   * @throws InvalidOptionsException when options are given, because a product has none
   */
  PricedItem price(ChosenItem chosen);
}
