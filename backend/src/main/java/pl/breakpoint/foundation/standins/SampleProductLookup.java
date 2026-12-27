package pl.breakpoint.foundation.standins;

import static pl.breakpoint.foundation.standins.SampleCatalog.PRODUCTS;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.springframework.context.annotation.Fallback;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.InvalidOptionsException;
import pl.breakpoint.foundation.contracts.ItemNotFoundException;
import pl.breakpoint.foundation.contracts.PricedItem;
import pl.breakpoint.foundation.contracts.Pricing;
import pl.breakpoint.foundation.contracts.ProductInfo;
import pl.breakpoint.foundation.contracts.ProductLookup;
import pl.breakpoint.foundation.contracts.ProductNotSellableException;
import pl.breakpoint.foundation.contracts.ProductPortion;
import pl.breakpoint.foundation.contracts.StockUse;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.TaxRate;

@Component
@Fallback
@Profile(Profiles.SAMPLE_DATA)
class SampleProductLookup implements ProductLookup {

  @Override
  public Optional<ProductInfo> findById(long id) {
    return Optional.ofNullable(PRODUCTS.get(id)).map(ProductData::info);
  }

  @Override
  public Optional<ProductInfo> findByCode(String code) {
    return products().filter(p -> p.code().equals(code)).findFirst();
  }

  @Override
  public List<ProductInfo> findByName(String text) {
    return products()
        .filter(p -> SamplePricing.nameContains(p.item().name(), text))
        .sorted(Comparator.comparingLong(p -> p.item().id()))
        .toList();
  }

  @Override
  public PricedItem price(ChosenItem chosen) {
    ProductData product = PRODUCTS.get(chosen.itemId());
    if (product == null) {
      throw new ItemNotFoundException();
    }
    if (!chosen.options().isEmpty()) {
      throw new InvalidOptionsException(InvalidOptionsException.Problem.UNKNOWN_OPTION);
    }
    Money price = product.info().price().orElseThrow(ProductNotSellableException::new);
    int quantity = chosen.quantity();
    Pricing pricing =
        new Pricing(
            price, price.times(quantity), TaxRate.VAT_23, product.costOf(Quantity.of(quantity)));
    ProductPortion used = new ProductPortion(chosen.itemId(), Quantity.of(quantity));
    return new PricedItem(
        product.info().item(),
        quantity,
        List.of(),
        pricing,
        new StockUse(product.stock(), List.of(used)));
  }

  private static java.util.stream.Stream<ProductInfo> products() {
    return PRODUCTS.values().stream().map(ProductData::info);
  }
}
