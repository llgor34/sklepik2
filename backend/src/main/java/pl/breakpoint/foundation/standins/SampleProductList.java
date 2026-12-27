package pl.breakpoint.foundation.standins;

import java.util.Comparator;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import pl.breakpoint.foundation.contracts.SampleProducts;
import pl.breakpoint.foundation.values.TaxRate;

@Component
@Profile(Profiles.SAMPLE_DATA)
class SampleProductList implements SampleProducts {

  @Override
  public List<Sample> all() {
    return SampleCatalog.PRODUCTS.values().stream()
        .sorted(Comparator.comparingLong(p -> p.info().item().id()))
        .map(p -> new Sample(p.info(), p.cost(), TaxRate.VAT_23, p.stock()))
        .toList();
  }
}
