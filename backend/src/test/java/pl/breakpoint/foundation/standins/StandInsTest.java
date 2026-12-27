package pl.breakpoint.foundation.standins;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import pl.breakpoint.foundation.contracts.ArticleLookup;
import pl.breakpoint.foundation.contracts.BreakLookup;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.ChosenOption;
import pl.breakpoint.foundation.contracts.DiscountCheck;
import pl.breakpoint.foundation.contracts.DiscountLookup;
import pl.breakpoint.foundation.contracts.ItemDetails;
import pl.breakpoint.foundation.contracts.ItemKind;
import pl.breakpoint.foundation.contracts.ItemNotFoundException;
import pl.breakpoint.foundation.contracts.LiveUpdates;
import pl.breakpoint.foundation.contracts.PricedItem;
import pl.breakpoint.foundation.contracts.ProductInfo;
import pl.breakpoint.foundation.contracts.ProductLookup;
import pl.breakpoint.foundation.contracts.ProductNotSellableException;
import pl.breakpoint.foundation.contracts.ProductPortion;
import pl.breakpoint.foundation.contracts.ShopBreak;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.Unit;

class StandInsTest {

  private static final Instant NOW = Instant.parse("2026-01-15T09:40:00Z"); // 10:40 in Warsaw

  @ParameterizedTest
  @ValueSource(strings = {"dev", "test"})
  void shouldAnswerWithSamples_whenTheProfileIsForDevelopment(String profile) {
    with(
        context -> {
          assertThat(context.getBean(ArticleLookup.class).findByName("")).hasSize(2);
          assertThat(context.getBean(ArticleLookup.class).findByName(""))
              .allSatisfy(a -> assertThat(a.optionGroups()).isNotEmpty());
          assertThat(context.getBean(BreakLookup.class).today()).hasSize(3);
          assertThat(context.getBean(ProductLookup.class).findByName("cola")).hasSize(1);
        },
        profile);
  }

  @ParameterizedTest
  @ValueSource(strings = {"prod", "other", "", "dev,prod"})
  void shouldAnswerWithNothing_whenTheProfileIsNotForDevelopment(String profiles) {
    with(
        context -> {
          ArticleLookup articles = context.getBean(ArticleLookup.class);
          ProductLookup products = context.getBean(ProductLookup.class);
          assertThat(articles.findByName("")).isEmpty();
          assertThat(articles.findByCode("5900000000011")).isEmpty();
          assertThat(products.findByName("")).isEmpty();
          assertThat(products.findByCode("5900000000101")).isEmpty();
          assertThatThrownBy(() -> articles.price(new ChosenItem(1, 1, List.of())))
              .isInstanceOf(ItemNotFoundException.class);
          assertThatThrownBy(() -> products.price(new ChosenItem(1, 1, List.of())))
              .isInstanceOf(ItemNotFoundException.class);
          assertThat(context.getBean(BreakLookup.class).today()).isEmpty();
          assertThat(context.getBean(BreakLookup.class).at(NOW)).isEmpty();
          assertThat(context.getBean(DiscountLookup.class).check("RABAT10", NOW))
              .isEqualTo(new DiscountCheck.Invalid(DiscountCheck.Reason.UNKNOWN_CODE));
          context.getBean(LiveUpdates.class).send("topic", "payload");
        },
        profiles.isEmpty() ? new String[0] : profiles.split(","));
  }

  @ParameterizedTest
  @ValueSource(strings = {"test", "prod"})
  void shouldUseTheRealImplementation_whenAModuleHasOne(String profile) {
    BreakLookup real =
        new BreakLookup() {
          @Override
          public List<ShopBreak> today() {
            return List.of();
          }

          @Override
          public Optional<ShopBreak> at(Instant time) {
            return Optional.empty();
          }
        };
    LiveUpdates live = (topic, payload) -> {};
    try (AnnotationConfigApplicationContext context = new AnnotationConfigApplicationContext()) {
      context.getEnvironment().setActiveProfiles(profile);
      context.registerBean("real", BreakLookup.class, () -> real);
      context.registerBean("realLive", LiveUpdates.class, () -> live);
      context.scan(StandInsTest.class.getPackageName());
      context.refresh();

      assertThat(context.getBean(BreakLookup.class)).isSameAs(real);
      assertThat(context.getBean(LiveUpdates.class)).isSameAs(live);
    }
  }

  @Test
  void shouldPriceAnArticleWithItsOptions_whenTheyFit() {
    with(
        context -> {
          // Two hot dogs, each with ketchup twice.
          PricedItem priced =
              context
                  .getBean(ArticleLookup.class)
                  .price(new ChosenItem(1, 2, List.of(new ChosenOption(1, 2))));

          assertThat(priced.pricing().unitPrice()).isEqualTo(Money.of(700));
          assertThat(priced.pricing().listPrice()).isEqualTo(Money.of(1400));
          // Two buns (60), two sausages (120) and 80 g of ketchup (1,00 zł per 100 g).
          assertThat(priced.pricing().estimatedCost()).isEqualTo(Money.of(440));
          assertThat(priced.options()).singleElement().extracting("count").isEqualTo(2);
          assertThat(priced.stock().portions())
              .containsExactly(
                  new ProductPortion(1, Quantity.of(2)),
                  new ProductPortion(2, Quantity.of(2)),
                  new ProductPortion(3, Quantity.of(80)));
          assertThat(priced.stock().stockLeft()).isEqualTo(Quantity.of(35));
        },
        "test");
  }

  @Test
  void shouldFindAnItemById_whenItExists() {
    with(
        context -> {
          ProductLookup products = context.getBean(ProductLookup.class);
          ArticleLookup articles = context.getBean(ArticleLookup.class);

          assertThat(products.findById(5)).map(p -> p.item().name()).contains("Cola 0,5 l");
          assertThat(articles.findById(2)).map(a -> a.item().name()).contains("Zapiekanka");
          assertThat(products.findById(999)).isEmpty();
          assertThat(articles.findById(999)).isEmpty();
        },
        "test");
    with(
        context -> {
          assertThat(context.getBean(ProductLookup.class).findById(5)).isEmpty();
          assertThat(context.getBean(ArticleLookup.class).findById(2)).isEmpty();
        },
        "prod");
  }

  // As once the catalog exists and only the articles are still samples.
  @Test
  void shouldLeaveProductsOut_whenTheLookupDoesNotKnowTheSampleCodes() {
    try (AnnotationConfigApplicationContext context = new AnnotationConfigApplicationContext()) {
      context.getEnvironment().setActiveProfiles("test");
      context.registerBean("real", ProductLookup.class, () -> mock(ProductLookup.class));
      context.scan(StandInsTest.class.getPackageName());
      context.refresh();
      ArticleLookup articles = context.getBean(ArticleLookup.class);

      PricedItem hotDog = articles.price(new ChosenItem(1, 2, List.of()));

      assertThat(hotDog.stock().portions()).isEmpty();
      assertThat(hotDog.pricing().listPrice()).isEqualTo(Money.of(1400));
      assertThat(articles.findById(2)).get().extracting("optionGroups").asList().isEmpty();
    }
  }

  @Test
  void shouldPriceAProduct_whenNoOptionsAreGiven() {
    with(
        context -> {
          PricedItem cola =
              context.getBean(ProductLookup.class).price(new ChosenItem(5, 3, List.of()));

          assertThat(cola.pricing().listPrice()).isEqualTo(Money.of(1350));
          assertThat(cola.stock().portions())
              .containsExactly(new ProductPortion(5, Quantity.of(3)));
        },
        "test");
  }

  // Mustard costs 4,99 zł per 100 g: 74.85 grosze for 15 g, 149.7 for 30 g.
  @ParameterizedTest
  @CsvSource({"1, 75", "2, 150"})
  void shouldCountTheCostPer100Grams_whenAnIngredientIsMeasured(int pieces, long mustardCost) {
    with(
        context -> {
          ArticleLookup articles = context.getBean(ArticleLookup.class);
          Money plain =
              articles.price(new ChosenItem(1, pieces, List.of())).pricing().estimatedCost();

          PricedItem priced =
              articles.price(new ChosenItem(1, pieces, List.of(new ChosenOption(2, 1))));

          assertThat(priced.pricing().estimatedCost().minus(plain))
              .isEqualTo(Money.of(mustardCost));
        },
        "test");
  }

  @ParameterizedTest
  @CsvSource({"G, 15, 75", "G, 50, 250", "G, 0.001, 0", "ML, 100, 499", "PCS, 3, 1497"})
  void shouldRoundHalfUp_whenTheCostOfAQuantityIsCounted(Unit unit, String quantity, long cost) {
    Optional<Money> price = unit == Unit.PCS ? Optional.of(Money.of(1000)) : Optional.empty();
    ItemDetails item = new ItemDetails(ItemKind.PRODUCT, 1, "p", "c");
    ProductData product =
        new ProductData(new ProductInfo(item, "1", price, unit), Money.of(499), Quantity.ZERO);

    assertThat(product.costOf(Quantity.of(quantity))).isEqualTo(Money.of(cost));
  }

  @Test
  void shouldFindButNotSellAnIngredient_whenItIsMeasuredInGrams() {
    with(
        context -> {
          ProductLookup products = context.getBean(ProductLookup.class);
          ProductInfo ketchup = products.findById(3).orElseThrow();

          assertThat(ketchup.price()).isEmpty();
          assertThat(products.findByCode(ketchup.code())).contains(ketchup);
          assertThat(products.findByName("ketchup")).containsExactly(ketchup);
          assertThatThrownBy(() -> products.price(new ChosenItem(3, 1, List.of())))
              .isInstanceOfSatisfying(
                  ProductNotSellableException.class,
                  error -> assertThat(error.code()).isEqualTo("PRODUCT_NOT_SELLABLE"));
        },
        "test");
  }

  @Test
  void shouldFindTheBreak_whenTheTimeInWarsawIsInsideIt() {
    with(
        context -> {
          BreakLookup breaks = context.getBean(BreakLookup.class);

          assertThat(breaks.at(NOW)).map(ShopBreak::id).contains(3L);
          assertThat(breaks.at(Instant.parse("2026-01-15T10:40:00Z"))).isEmpty();
        },
        "test");
  }

  @Test
  void shouldTellWhyACodeIsNotValid_whenItIsExpiredOrUnknown() {
    with(
        context -> {
          DiscountLookup discounts = context.getBean(DiscountLookup.class);

          assertThat(discounts.check("rabat10", NOW)).isInstanceOf(DiscountCheck.Valid.class);
          assertThat(discounts.check("LATO2025", NOW))
              .isEqualTo(new DiscountCheck.Invalid(DiscountCheck.Reason.EXPIRED));
          assertThat(discounts.check("NONE", NOW))
              .isEqualTo(new DiscountCheck.Invalid(DiscountCheck.Reason.UNKNOWN_CODE));
        },
        "test");
  }

  private static void with(Consumer<AnnotationConfigApplicationContext> check, String... profiles) {
    try (AnnotationConfigApplicationContext context = new AnnotationConfigApplicationContext()) {
      context.getEnvironment().setActiveProfiles(profiles);
      context.scan(StandInsTest.class.getPackageName());
      context.refresh();
      check.accept(context);
    }
  }
}
