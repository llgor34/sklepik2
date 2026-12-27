package pl.breakpoint.foundation.standins;

import java.util.List;
import java.util.Map;
import pl.breakpoint.foundation.contracts.ArticleInfo;
import pl.breakpoint.foundation.contracts.ArticleOption;
import pl.breakpoint.foundation.contracts.ItemDetails;
import pl.breakpoint.foundation.contracts.ItemKind;
import pl.breakpoint.foundation.contracts.OptionGroup;
import pl.breakpoint.foundation.contracts.OptionRule;
import pl.breakpoint.foundation.contracts.ProductInfo;
import pl.breakpoint.foundation.contracts.ProductPortion;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.TaxRate;
import pl.breakpoint.foundation.values.Unit;

/** Invented products and two articles with options. */
public final class SampleCatalog {

  static final ProductData BUN =
      product(named(1, "Bułka", "Pieczywo"), Unit.PCS, price(150, 60), "40");
  static final ProductData SAUSAGE =
      product(named(2, "Parówka", "Mięso"), Unit.PCS, price(250, 120), "35");
  static final ProductData KETCHUP =
      product(named(3, "Ketchup", "Sosy"), Unit.G, price(100, 1), "2000");
  static final ProductData MUSTARD =
      product(named(4, "Musztarda", "Sosy"), Unit.G, price(100, 2), "900");
  static final ProductData COLA =
      product(named(5, "Cola 0,5 l", "Napoje"), Unit.PCS, price(450, 250), "24");
  static final ProductData BAGUETTE =
      product(named(6, "Bagietka", "Pieczywo"), Unit.PCS, price(300, 140), "12");
  static final ProductData CHEESE =
      product(named(7, "Ser", "Nabiał"), Unit.G, price(200, 3), "1500");

  static final Map<Long, ProductData> PRODUCTS =
      Map.of(1L, BUN, 2L, SAUSAGE, 3L, KETCHUP, 4L, MUSTARD, 5L, COLA, 6L, BAGUETTE, 7L, CHEESE);

  public static final ArticleData HOT_DOG =
      new ArticleData(
          article(named(1, "Hot dog", "Przekąski"), "5900000000011", 700, List.of(sauces())),
          TaxRate.VAT_8,
          List.of(portion(BUN, "1"), portion(SAUSAGE, "1")));

  public static final ArticleData ZAPIEKANKA =
      new ArticleData(
          article(
              named(2, "Zapiekanka", "Przekąski"),
              "5900000000028",
              900,
              List.of(extras(), sauce())),
          TaxRate.VAT_8,
          List.of(portion(BAGUETTE, "1"), portion(CHEESE, "50")));

  private SampleCatalog() {}

  private static OptionGroup sauces() {
    return new OptionGroup(
        1,
        "Sos",
        new OptionRule(0, 2, true),
        List.of(
            option(1, "Ketchup", 0, portion(KETCHUP, "20")),
            option(2, "Musztarda", 0, portion(MUSTARD, "15"))));
  }

  private static OptionGroup extras() {
    return new OptionGroup(
        2,
        "Dodatki",
        new OptionRule(0, 2, false),
        List.of(
            option(3, "Podwójny ser", 200, portion(CHEESE, "40")),
            option(4, "Parówka", 250, portion(SAUSAGE, "1"))));
  }

  // One sauce, and it has to be chosen.
  private static OptionGroup sauce() {
    return new OptionGroup(
        3,
        "Sos",
        new OptionRule(1, 1, false),
        List.of(
            option(5, "Ketchup", 0, portion(KETCHUP, "20")),
            option(6, "Musztarda", 0, portion(MUSTARD, "15"))));
  }

  private static Named named(long id, String name, String category) {
    return new Named(id, name, category);
  }

  private static Price price(long grosze, long costPerUnit) {
    return new Price(Money.of(grosze), Money.of(costPerUnit));
  }

  private static ProductData product(Named named, Unit unit, Price price, String stock) {
    ItemDetails item = details(ItemKind.PRODUCT, named);
    String code = "59000000001%02d".formatted(named.id());
    return new ProductData(
        new ProductInfo(item, code, price.sale(), unit), price.cost(), Quantity.of(stock));
  }

  private static ArticleInfo article(
      Named named, String code, long price, List<OptionGroup> groups) {
    return new ArticleInfo(details(ItemKind.ARTICLE, named), code, Money.of(price), groups);
  }

  private static ItemDetails details(ItemKind kind, Named named) {
    return new ItemDetails(kind, named.id(), named.name(), named.category());
  }

  private static ArticleOption option(long id, String name, long change, ProductPortion portion) {
    return new ArticleOption(id, name, Money.of(change), portion);
  }

  private static ProductPortion portion(ProductData product, String quantity) {
    return new ProductPortion(product.info().item().id(), Quantity.of(quantity));
  }

  private record Named(long id, String name, String category) {}

  private record Price(Money sale, Money cost) {}
}
