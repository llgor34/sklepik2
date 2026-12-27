package pl.breakpoint.foundation.standins;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import pl.breakpoint.foundation.contracts.ArticleInfo;
import pl.breakpoint.foundation.contracts.ArticleOption;
import pl.breakpoint.foundation.contracts.ItemDetails;
import pl.breakpoint.foundation.contracts.ItemKind;
import pl.breakpoint.foundation.contracts.OptionGroup;
import pl.breakpoint.foundation.contracts.OptionRule;
import pl.breakpoint.foundation.contracts.ProductInfo;
import pl.breakpoint.foundation.contracts.ProductLookup;
import pl.breakpoint.foundation.contracts.ProductPortion;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.TaxRate;
import pl.breakpoint.foundation.values.Unit;

/** Invented products and two articles with options. */
final class SampleCatalog {

  static final ProductData BUN =
      product(named(1, "Bułka", "Pieczywo"), Unit.PCS, price(150, 60), "40");
  static final ProductData SAUSAGE =
      product(named(2, "Parówka", "Mięso"), Unit.PCS, price(250, 120), "35");
  static final ProductData KETCHUP =
      product(named(3, "Ketchup", "Sosy"), Unit.G, costPer100(100), "2000");
  static final ProductData MUSTARD =
      product(named(4, "Musztarda", "Sosy"), Unit.G, costPer100(499), "900");
  static final ProductData COLA =
      product(named(5, "Cola 0,5 l", "Napoje"), Unit.PCS, price(450, 250), "24");
  static final ProductData BAGUETTE =
      product(named(6, "Bagietka", "Pieczywo"), Unit.PCS, price(300, 140), "12");
  static final ProductData CHEESE =
      product(named(7, "Ser", "Nabiał"), Unit.G, costPer100(300), "1500");

  static final Map<Long, ProductData> PRODUCTS =
      Map.of(1L, BUN, 2L, SAUSAGE, 3L, KETCHUP, 4L, MUSTARD, 5L, COLA, 6L, BAGUETTE, 7L, CHEESE);

  private final ProductLookup products;
  private final Map<Long, ProductData> ingredients = new HashMap<>();

  private SampleCatalog(ProductLookup products) {
    this.products = products;
  }

  /** The sample articles, made of those sample products that the lookup knows now. */
  static List<ArticleData> articles(ProductLookup products) {
    SampleCatalog catalog = new SampleCatalog(products);
    return List.of(catalog.hotDog(), catalog.zapiekanka());
  }

  private ArticleData hotDog() {
    return new ArticleData(
        article(named(1, "Hot dog", "Przekąski"), "5900000000011", 700, groups(sauces())),
        TaxRate.VAT_8,
        recipe(new Ingredient(BUN, "1"), new Ingredient(SAUSAGE, "1")),
        ingredients);
  }

  private ArticleData zapiekanka() {
    return new ArticleData(
        article(
            named(2, "Zapiekanka", "Przekąski"), "5900000000028", 900, groups(extras(), sauce())),
        TaxRate.VAT_8,
        recipe(new Ingredient(BAGUETTE, "1"), new Ingredient(CHEESE, "50")),
        ingredients);
  }

  private OptionGroup sauces() {
    return group(
        1,
        "Sos",
        new OptionRule(0, 2, true),
        option(1, "Ketchup", 0, new Ingredient(KETCHUP, "20")),
        option(2, "Musztarda", 0, new Ingredient(MUSTARD, "15")));
  }

  private OptionGroup extras() {
    return group(
        2,
        "Dodatki",
        new OptionRule(0, 2, false),
        option(3, "Podwójny ser", 200, new Ingredient(CHEESE, "40")),
        option(4, "Parówka", 250, new Ingredient(SAUSAGE, "1")));
  }

  // One sauce, and it has to be chosen.
  private OptionGroup sauce() {
    return group(
        3,
        "Sos",
        new OptionRule(1, 1, false),
        option(5, "Ketchup", 0, new Ingredient(KETCHUP, "20")),
        option(6, "Musztarda", 0, new Ingredient(MUSTARD, "15")));
  }

  // An option is left out with its product, and a group with no option left.
  private static List<OptionGroup> groups(OptionGroup... groups) {
    return Stream.of(groups).filter(g -> !g.options().isEmpty()).toList();
  }

  @SafeVarargs
  private static OptionGroup group(
      long id, String name, OptionRule rule, Optional<ArticleOption>... options) {
    List<ArticleOption> known = Stream.of(options).flatMap(Optional::stream).toList();
    return new OptionGroup(id, name, rule, known);
  }

  private Optional<ArticleOption> option(long id, String name, long change, Ingredient used) {
    return portion(used).map(p -> new ArticleOption(id, name, Money.of(change), p));
  }

  private List<ProductPortion> recipe(Ingredient... ingredients) {
    return Stream.of(ingredients).map(this::portion).flatMap(Optional::stream).toList();
  }

  private Optional<ProductPortion> portion(Ingredient used) {
    Optional<ProductInfo> found = products.findByCode(used.product().info().code());
    found.ifPresent(p -> ingredients.put(p.item().id(), used.product()));
    return found.map(p -> new ProductPortion(p.item().id(), Quantity.of(used.quantity())));
  }

  private static Named named(long id, String name, String category) {
    return new Named(id, name, category);
  }

  // Sold by the piece: a selling price and the cost of one.
  private static Price price(long grosze, long cost) {
    return new Price(Optional.of(Money.of(grosze)), Money.of(cost));
  }

  // An ingredient in grams or millilitres: no selling price.
  private static Price costPer100(long cost) {
    return new Price(Optional.empty(), Money.of(cost));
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

  private record Named(long id, String name, String category) {}

  private record Price(Optional<Money> sale, Money cost) {}

  private record Ingredient(ProductData product, String quantity) {}
}
