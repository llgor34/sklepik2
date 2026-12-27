package pl.breakpoint.catalog;

import static pl.breakpoint.foundation.lists.Filters.containing;
import static pl.breakpoint.foundation.lists.Filters.is;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import pl.breakpoint.foundation.ApiException;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.InvalidOptionsException;
import pl.breakpoint.foundation.contracts.ItemDetails;
import pl.breakpoint.foundation.contracts.ItemKind;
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

/**
 * Replaces the stand-in: the other modules see the real products through this. A refusal is an
 * answer, not a failure: a caller that handles it may still commit its own transaction.
 */
@Component
@Transactional(readOnly = true, noRollbackFor = ApiException.class)
class CatalogProductLookup implements ProductLookup {

  private final ProductRepository products;

  CatalogProductLookup(ProductRepository products) {
    this.products = products;
  }

  @Override
  public Optional<ProductInfo> findById(long id) {
    return products.findById(id).map(CatalogProductLookup::info);
  }

  @Override
  public Optional<ProductInfo> findByCode(String code) {
    return products.findByCode(code).filter(Product::active).map(CatalogProductLookup::info);
  }

  @Override
  public List<ProductInfo> findByName(String text) {
    Specification<Product> active = is("active", true);
    return products.findAll(active.and(containing(text, "name")), Sort.by("id")).stream()
        .map(CatalogProductLookup::info)
        .toList();
  }

  @Override
  public PricedItem price(ChosenItem chosen) {
    Product product =
        products
            .findById(chosen.itemId())
            .filter(Product::active)
            .orElseThrow(ItemNotFoundException::new);
    if (!chosen.options().isEmpty()) {
      throw new InvalidOptionsException(InvalidOptionsException.Problem.UNKNOWN_OPTION);
    }
    Money price = product.price();
    if (price == null) {
      throw new ProductNotSellableException();
    }
    Quantity pieces = Quantity.of(chosen.quantity());
    Pricing pricing =
        new Pricing(
            price, price.times(chosen.quantity()), product.taxRate(), product.costOf(pieces));
    StockUse stock =
        new StockUse(product.stock(), List.of(new ProductPortion(product.id(), pieces)));
    return new PricedItem(details(product), chosen.quantity(), List.of(), pricing, stock);
  }

  private static ProductInfo info(Product product) {
    return new ProductInfo(
        details(product), product.code(), Optional.ofNullable(product.price()), product.unit());
  }

  private static ItemDetails details(Product product) {
    return new ItemDetails(
        ItemKind.PRODUCT, product.id(), product.name(), product.category().name());
  }
}
