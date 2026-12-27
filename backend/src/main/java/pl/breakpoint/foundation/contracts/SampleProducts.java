package pl.breakpoint.foundation.contracts;

import java.util.List;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.TaxRate;

/**
 * The invented products behind the sample articles and test sales, so that catalog can fill an
 * empty database with them in dev. Only the dev and test profiles have it.
 */
public interface SampleProducts {

  /** In the order of their ids. */
  List<Sample> all();

  /** {@code cost} is for one piece, or for 100 g or 100 ml. */
  record Sample(ProductInfo info, Money cost, TaxRate taxRate, Quantity stock) {}
}
