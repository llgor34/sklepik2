package pl.breakpoint.foundation.standins;

import static pl.breakpoint.foundation.standins.SampleCatalog.PRODUCTS;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import pl.breakpoint.foundation.contracts.ArticleOption;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.PricedItem;
import pl.breakpoint.foundation.contracts.Pricing;
import pl.breakpoint.foundation.contracts.ProductPortion;
import pl.breakpoint.foundation.contracts.SelectedOption;
import pl.breakpoint.foundation.contracts.StockUse;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;

/** How the sample items are priced. */
public final class SamplePricing {

  private static final Locale POLISH = Locale.of("pl", "PL");

  private SamplePricing() {}

  static boolean nameContains(String name, String text) {
    return name.toLowerCase(POLISH).contains(text.toLowerCase(POLISH));
  }

  public static PricedItem article(ArticleData article, ChosenItem chosen) {
    List<ArticleOption> options = article.info().choose(chosen.options());
    Money unitPrice = article.info().price();
    List<ProductPortion> portions = new ArrayList<>(article.recipe());
    for (ArticleOption option : options) {
      unitPrice = unitPrice.plus(option.priceChange());
      portions.add(option.portion());
    }
    List<ProductPortion> used = total(portions, chosen.quantity());
    return new PricedItem(
        article.info().item(),
        chosen.quantity(),
        selected(options),
        new Pricing(unitPrice, unitPrice.times(chosen.quantity()), article.taxRate(), cost(used)),
        new StockUse(piecesLeft(article.recipe()), used));
  }

  private static List<SelectedOption> selected(List<ArticleOption> options) {
    Map<Long, SelectedOption> counted = new LinkedHashMap<>();
    for (ArticleOption option : options) {
      counted.merge(
          option.id(),
          new SelectedOption(option.id(), option.name(), 1),
          (a, b) -> new SelectedOption(a.optionId(), a.name(), a.count() + b.count()));
    }
    return List.copyOf(counted.values());
  }

  // One entry per product.
  private static List<ProductPortion> total(List<ProductPortion> portions, int pieces) {
    Map<Long, Quantity> sums = new LinkedHashMap<>();
    portions.forEach(p -> sums.merge(p.productId(), p.quantity().times(pieces), Quantity::plus));
    return sums.entrySet().stream().map(e -> new ProductPortion(e.getKey(), e.getValue())).toList();
  }

  private static Money cost(List<ProductPortion> portions) {
    return portions.stream()
        .map(p -> PRODUCTS.get(p.productId()).costPerUnit().times(p.quantity()))
        .reduce(Money.ZERO, Money::plus);
  }

  private static Quantity piecesLeft(List<ProductPortion> recipe) {
    return recipe.stream()
        .map(p -> pieces(PRODUCTS.get(p.productId()).stock(), p.quantity()))
        .min(Quantity::compareTo)
        .orElse(Quantity.ZERO);
  }

  private static Quantity pieces(Quantity stock, Quantity portion) {
    BigDecimal pieces = stock.value().divide(portion.value(), 0, RoundingMode.FLOOR);
    return Quantity.of(pieces);
  }
}
