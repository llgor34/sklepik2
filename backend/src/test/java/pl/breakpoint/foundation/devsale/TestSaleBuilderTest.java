package pl.breakpoint.foundation.devsale;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import pl.breakpoint.foundation.contracts.ArticleLookup;
import pl.breakpoint.foundation.contracts.BreakLookup;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.DiscountCheck;
import pl.breakpoint.foundation.contracts.DiscountLookup;
import pl.breakpoint.foundation.contracts.DiscountValue;
import pl.breakpoint.foundation.contracts.ItemDetails;
import pl.breakpoint.foundation.contracts.ItemKind;
import pl.breakpoint.foundation.contracts.PricedItem;
import pl.breakpoint.foundation.contracts.Pricing;
import pl.breakpoint.foundation.contracts.ProductInfo;
import pl.breakpoint.foundation.contracts.ProductLookup;
import pl.breakpoint.foundation.contracts.SaleRef;
import pl.breakpoint.foundation.contracts.SaleSnapshot;
import pl.breakpoint.foundation.contracts.StockUse;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.TaxRate;
import pl.breakpoint.foundation.values.Unit;

class TestSaleBuilderTest {

  private static final Clock CLOCK = Clock.fixed(Instant.EPOCH, ZoneOffset.UTC);
  private static final SaleRef REF = new SaleRef(1, 1, Instant.EPOCH);

  private final ProductLookup products = mock(ProductLookup.class);
  private final ArticleLookup articles = mock(ArticleLookup.class);
  private final BreakLookup breaks = mock(BreakLookup.class);
  private final DiscountLookup discounts = mock(DiscountLookup.class);

  @Test
  void shouldNameTheProblem_whenThereIsNothingToSell() {
    ItemDetails flour = new ItemDetails(ItemKind.PRODUCT, 8, "Mąka", "Sypkie");
    when(products.findByName(""))
        .thenReturn(List.of(new ProductInfo(flour, "8", Optional.empty(), Unit.G)));

    assertThatThrownBy(this::build)
        .isInstanceOfSatisfying(
            NothingToSellException.class,
            error -> assertThat(error.code()).isEqualTo("NOTHING_TO_SELL"));
  }

  @Test
  void shouldTakeNoMoreThanTheLineCosts_whenTheFixedAmountIsLarger() {
    ItemDetails item = new ItemDetails(ItemKind.PRODUCT, 7, "Woda", "Napoje");
    Money price = Money.of(200);
    when(products.findByName(""))
        .thenReturn(List.of(new ProductInfo(item, "7", Optional.of(price), Unit.PCS)));
    when(products.price(new ChosenItem(7, 1, List.of())))
        .thenReturn(
            new PricedItem(
                item,
                1,
                List.of(),
                new Pricing(price, price, TaxRate.VAT_23, Money.ZERO),
                new StockUse(Quantity.ZERO, List.of())));
    when(discounts.check(any(), any()))
        .thenReturn(
            new DiscountCheck.Valid(
                "RABAT10", new DiscountValue.FixedAmount(Money.of(500)), ItemKind.PRODUCT));

    SaleSnapshot sale = build();

    assertThat(sale.breaks().sale()).isNull();
    assertThat(sale.payment().total()).isEqualTo(Money.ZERO);
    assertThat(sale.payment().discount().amount()).isEqualTo(price);
  }

  private SaleSnapshot build() {
    TestDiscount discount = new TestDiscount(discounts, CLOCK);
    return new TestSaleBuilder(products, articles, breaks, discount, CLOCK).sale(REF, 1);
  }
}
