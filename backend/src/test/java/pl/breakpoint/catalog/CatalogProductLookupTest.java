package pl.breakpoint.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.ChosenOption;
import pl.breakpoint.foundation.contracts.InvalidOptionsException;
import pl.breakpoint.foundation.contracts.ItemNotFoundException;
import pl.breakpoint.foundation.contracts.PricedItem;
import pl.breakpoint.foundation.contracts.ProductInfo;
import pl.breakpoint.foundation.contracts.ProductLookup;
import pl.breakpoint.foundation.contracts.ProductNotSellableException;
import pl.breakpoint.foundation.contracts.ProductPortion;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.TaxRate;
import pl.breakpoint.foundation.values.Unit;

/** The contract's promises, asked the way another module asks. */
class CatalogProductLookupTest extends CatalogIntegrationTest {

  @Autowired ProductLookup lookup;
  @Autowired TransactionTemplate transaction;

  private long cola;
  private long ketchup;
  private long old;

  @BeforeEach
  void addProducts() throws Exception {
    long category = category("Napoje");
    cola = id(product("Cola 100%", "AB-1", category).put("price", 450).put("cost", 250));
    ketchup = id(product("Ketchup", "k", category).put("unit", "G").putNull("price"));
    old = id(product("Cola stara", "old", category));
    replace(PRODUCTS + "/" + old + "/active", object().put("active", false));
  }

  private long id(tools.jackson.databind.node.ObjectNode product) throws Exception {
    return added(product).get("id").asLong();
  }

  @Test
  void shouldFindById_alsoWhenInactive() {
    ProductInfo found = lookup.findById(old).orElseThrow();

    assertThat(found.item().name()).isEqualTo("Cola stara");
    assertThat(found.item().category()).isEqualTo("Napoje");
    assertThat(found.code()).isEqualTo("old");
    assertThat(found.price()).contains(Money.of(250));
    assertThat(found.unit()).isEqualTo(Unit.PCS);
    assertThat(lookup.findById(999_999)).isEmpty();
  }

  @Test
  void shouldFindByCodeInAnyCase_onlyAnActiveProduct() {
    assertThat(lookup.findByCode("ab-1")).map(p -> p.item().id()).contains(cola);
    assertThat(lookup.findByCode("AB")).isEmpty();
    assertThat(lookup.findByCode("old")).isEmpty();
  }

  @Test
  void shouldFindByName_onlyActiveProductsAndSignsAsThemselves() {
    assertThat(lookup.findByName("cola")).extracting(p -> p.item().id()).containsExactly(cola);
    assertThat(lookup.findByName("%")).extracting(p -> p.item().id()).containsExactly(cola);
    assertThat(lookup.findByName("_")).isEmpty();
    assertThat(lookup.findByName("")).extracting(p -> p.item().id()).containsExactly(cola, ketchup);
    assertThat(lookup.findByName("AB-1")).isEmpty();
  }

  @Test
  void shouldPriceTheWholeQuantity_whenTheProductIsSoldByThePiece() {
    PricedItem priced = lookup.price(new ChosenItem(cola, 3, List.of()));

    assertThat(priced.pricing().unitPrice()).isEqualTo(Money.of(450));
    assertThat(priced.pricing().listPrice()).isEqualTo(Money.of(1350));
    assertThat(priced.pricing().estimatedCost()).isEqualTo(Money.of(750));
    assertThat(priced.pricing().taxRate()).isEqualTo(TaxRate.VAT_8);
    assertThat(priced.stock().stockLeft()).isEqualTo(Quantity.of(10));
    assertThat(priced.stock().portions()).containsExactly(new ProductPortion(cola, Quantity.of(3)));
  }

  @Test
  void shouldRefuseThePrice_whenTheProductCannotBeSoldLikeThat() {
    assertThatThrownBy(() -> lookup.price(new ChosenItem(ketchup, 1, List.of())))
        .isInstanceOf(ProductNotSellableException.class);
    assertThatThrownBy(() -> lookup.price(new ChosenItem(old, 1, List.of())))
        .isInstanceOf(ItemNotFoundException.class);
    assertThatThrownBy(() -> lookup.price(new ChosenItem(999_999, 1, List.of())))
        .isInstanceOf(ItemNotFoundException.class);
    assertThatThrownBy(() -> lookup.price(new ChosenItem(cola, 1, List.of(new ChosenOption(1, 1)))))
        .isInstanceOf(InvalidOptionsException.class);
  }

  @Test
  void shouldLetTheCallerCommit_whenItHandlesARefusedPrice() {
    transaction.executeWithoutResult(status -> {
      jdbc.update("UPDATE catalog_product SET stock = 7 WHERE id = ?", cola);
      assertThatThrownBy(() -> lookup.price(new ChosenItem(ketchup, 1, List.of())))
          .isInstanceOf(ProductNotSellableException.class);
    });

    assertThat(lookup.findById(cola)).isPresent();
    assertThat(
            jdbc.queryForObject(
                "SELECT stock FROM catalog_product WHERE id = ?", Integer.class, cola))
        .isEqualTo(7);
  }

  @Test
  void shouldRefuseTheRow_whenTheDatabaseRulesAreBroken() {
    assertThatThrownBy(() -> jdbc.update("UPDATE catalog_product SET price = NULL"))
        .hasMessageContaining("ck_catalog_product_price");
    assertThatThrownBy(() -> jdbc.update("UPDATE catalog_product SET cost = -1"))
        .hasMessageContaining("ck_catalog_product_cost_amount");
  }
}
