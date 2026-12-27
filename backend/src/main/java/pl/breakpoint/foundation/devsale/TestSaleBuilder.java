package pl.breakpoint.foundation.devsale;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import pl.breakpoint.foundation.contracts.ArticleInfo;
import pl.breakpoint.foundation.contracts.ArticleLookup;
import pl.breakpoint.foundation.contracts.BreakLookup;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.ChosenOption;
import pl.breakpoint.foundation.contracts.OptionGroup;
import pl.breakpoint.foundation.contracts.PricedItem;
import pl.breakpoint.foundation.contracts.ProductLookup;
import pl.breakpoint.foundation.contracts.SaleBreaks;
import pl.breakpoint.foundation.contracts.SaleParties;
import pl.breakpoint.foundation.contracts.SaleRef;
import pl.breakpoint.foundation.contracts.SaleSnapshot;
import pl.breakpoint.foundation.contracts.ShopBreak;
import pl.breakpoint.foundation.values.PaymentMethod;

/**
 * A sale of one sellable product and one article, made from whatever the lookups know now; what
 * they do not have is left out.
 */
@Component
@Profile("dev & !prod")
class TestSaleBuilder {

  private static final long SELLER = 1;

  private final ProductLookup products;
  private final ArticleLookup articles;
  private final BreakLookup breaks;
  private final TestDiscount discount;
  private final Clock clock;

  TestSaleBuilder(
      ProductLookup products,
      ArticleLookup articles,
      BreakLookup breaks,
      TestDiscount discount,
      Clock clock) {
    this.products = products;
    this.articles = articles;
    this.breaks = breaks;
    this.discount = discount;
    this.clock = clock;
  }

  /**
   * @throws NothingToSellException when the lookups have neither an article nor a sellable product
   */
  SaleSnapshot sale(SaleRef ref, int articleQuantity) {
    List<PricedItem> items = items(articleQuantity);
    if (items.isEmpty()) {
      throw new NothingToSellException();
    }
    TestDiscount.Result result = discount.apply(items);
    return new SaleSnapshot(
        ref,
        new SaleParties(SELLER, null),
        result.payment(PaymentMethod.CASH),
        saleBreaks(),
        result.lines());
  }

  private List<PricedItem> items(int articleQuantity) {
    List<PricedItem> items = new ArrayList<>();
    products.findByName("").stream()
        .filter(p -> p.price().isPresent())
        .findFirst()
        .ifPresent(p -> items.add(products.price(new ChosenItem(p.item().id(), 1, List.of()))));
    articles.findByName("").stream()
        .findFirst()
        .ifPresent(a -> items.add(articles.price(chosen(a, articleQuantity))));
    return items;
  }

  // As few options as the article allows.
  private static ChosenItem chosen(ArticleInfo article, int quantity) {
    List<ChosenOption> options =
        article.optionGroups().stream().flatMap(TestSaleBuilder::required).toList();
    return new ChosenItem(article.item().id(), quantity, options);
  }

  private static Stream<ChosenOption> required(OptionGroup group) {
    int min = group.rule().min();
    if (min == 0 || group.options().isEmpty()) {
      return Stream.empty();
    }
    if (group.rule().repeatsAllowed()) {
      return Stream.of(new ChosenOption(group.options().getFirst().id(), min));
    }
    return group.options().stream().limit(min).map(o -> new ChosenOption(o.id(), 1));
  }

  // Outside a break the first of the day stands in, so that receivers get one to work with.
  private SaleBreaks saleBreaks() {
    List<ShopBreak> today = breaks.today();
    if (today.isEmpty()) {
      return new SaleBreaks(null, null);
    }
    ShopBreak now = breaks.at(clock.instant()).orElse(today.getFirst());
    return new SaleBreaks(now, today.getLast());
  }
}
