package pl.breakpoint.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** Adding products: the rules of the spec §03 and the errors of the contract. */
class ProductApiTest extends CatalogIntegrationTest {

  private long sauces;

  @BeforeEach
  void addCategory() throws Exception {
    sauces = category("Sosy");
  }

  @Test
  void shouldReturnEveryField_whenAProductIsAdded() throws Exception {
    JsonNode added = added(product("  Bułka ", " 590001 ", sauces).put("lowStockLimit", 2.5));

    JsonNode found = json(read(PRODUCTS + "/" + added.get("id").asLong()));

    assertThat(found).isEqualTo(added);
    assertThat(found.get("name").asString()).isEqualTo("Bułka");
    assertThat(found.get("code").asString()).isEqualTo("590001");
    assertThat(found.get("category").get("name").asString()).isEqualTo("Sosy");
    assertThat(found.get("price").asLong()).isEqualTo(250);
    assertThat(found.get("cost").asLong()).isEqualTo(120);
    assertThat(found.get("taxRate").asString()).isEqualTo("VAT_8");
    assertThat(found.get("stock").asDecimal()).isEqualByComparingTo("10");
    assertThat(found.get("lowStockLimit").asDecimal()).isEqualByComparingTo("2.5");
    assertThat(found.get("active").asBoolean()).isTrue();
    assertThat(found.get("version").asLong()).isZero();
  }

  @ParameterizedTest
  @ValueSource(strings = {"G", "ML"})
  void shouldKeepNoPrice_whenTheProductIsAnIngredient(String unit) throws Exception {
    JsonNode added =
        added(product("Ketchup", "1", sauces).put("unit", unit).putNull("price").put("cost", 100));

    assertThat(added.get("price").isNull()).isTrue();
    assertThat(added.get("cost").asLong()).isEqualTo(100);
    assertThat(added.get("lowStockLimit").isNull()).isTrue();
  }

  @ParameterizedTest
  @CsvSource({"PCS, , Podaj cenę.", "G, 1, nie ma ceny", "ML, 0, nie ma ceny"})
  void shouldNameThePriceField_whenPriceAndUnitDoNotFit(String unit, Long price, String message)
      throws Exception {
    MvcResult result =
        create(PRODUCTS, product("X", "1", sauces).put("unit", unit).put("price", price));

    assertFieldError(result, "price", message);
  }

  @ParameterizedTest
  @CsvSource({
    "price, -1",
    "price, 1000000000",
    "cost, -1",
    "cost, 1000000000",
    "stock, 1000000000",
    "stock, -1000000000",
    "lowStockLimit, -0.001"
  })
  void shouldNameTheField_whenANumberIsOutOfRange(String field, String value) throws Exception {
    ObjectNode body = product("X", "1", sauces);
    body.put(field, new java.math.BigDecimal(value));

    assertFieldError(create(PRODUCTS, body), field, "");
  }

  @ParameterizedTest
  @CsvSource({"price, 0", "cost, 999999999", "stock, -5.5", "lowStockLimit, 0"})
  void shouldAccept_whenANumberIsAtItsBoundary(String field, String value) throws Exception {
    ObjectNode body = product("X", "1", sauces);
    body.put(field, new java.math.BigDecimal(value));

    assertThat(added(body).get(field).asDecimal()).isEqualByComparingTo(value);
  }

  @ParameterizedTest
  @CsvSource({"price, 1.5", "stock, 0.0001", "unit, KG", "taxRate, VAT_7"})
  void shouldRefuseTheRequest_whenAValueHasNoMeaning(String field, String value) throws Exception {
    ObjectNode body = product("X", "1", sauces).put(field, value);

    MvcResult result = create(PRODUCTS, body);

    assertThat(status(result)).isEqualTo(400);
    assertThat(json(result).get("code").asString()).isEqualTo("BAD_REQUEST");
  }

  @Test
  void shouldNameEveryMissingField_whenTheBodyIsEmpty() throws Exception {
    MvcResult result = create(PRODUCTS, object());

    assertThat(status(result)).isEqualTo(400);
    assertThat(json(result).get("errors").findValuesAsString("field"))
        .containsExactlyInAnyOrder(
            "name", "code", "categoryId", "unit", "cost", "taxRate", "stock");
  }

  @ParameterizedTest
  @CsvSource({"name, 100", "code, 64"})
  void shouldRefuse_whenATextIsBlankOrTooLong(String field, int longest) throws Exception {
    assertFieldError(
        create(PRODUCTS, product("X", "1", sauces).put(field, "  ")), field, "wymagane");
    assertFieldError(
        create(PRODUCTS, product("X", "1", sauces).put(field, "a".repeat(longest + 1))),
        field,
        "Najwyżej");
    added(product("X", "1", sauces).put(field, "a".repeat(longest)));
  }

  @Test
  void shouldNameTheCategoryField_whenTheCategoryDoesNotExist() throws Exception {
    assertFieldError(
        create(PRODUCTS, product("X", "1", sauces + 999)), "categoryId", "Wybierz kategorię");
  }

  @Test
  void shouldNameTheCodeField_whenTheCodeIsTakenInAnyCase() throws Exception {
    added(product("Ketchup", "abc-1", sauces));

    assertFieldError(
        create(PRODUCTS, product("Musztarda", "ABC-1", sauces)), "code", "inny produkt");
  }

  @Test
  void shouldNameTheCodeField_whenTwoPeopleAddTheCodeAtTheSameMoment() throws Exception {
    String other =
        """
        INSERT INTO catalog_product (version, created_at, updated_at, name, code, category_id,
          unit, price, cost, tax_rate, stock, active)
        VALUES (0, NOW(6), NOW(6), 'Pierwszy', 'same', %d, 'PCS', 1, 1, 'VAT_8', 0, TRUE)
        """
            .formatted(sauces);

    MvcResult result =
        whileUncommitted(other, () -> create(PRODUCTS, product("Drugi", "SAME", sauces)));

    assertFieldError(result, "code", "inny produkt");
    assertThat(json(read(PRODUCTS)).get("total").asLong()).isEqualTo(1);
  }

  @Test
  void shouldAnswerNotFound_whenTheProductDoesNotExist() throws Exception {
    MvcResult result = read(PRODUCTS + "/999999");

    assertThat(status(result)).isEqualTo(404);
    assertThat(json(result).get("code").asString()).isEqualTo("ITEM_NOT_FOUND");
  }

  static void assertFieldError(MvcResult result, String field, String message) throws Exception {
    assertThat(status(result)).isEqualTo(400);
    JsonNode body = json(result);
    assertThat(body.get("code").asString()).isEqualTo("BAD_REQUEST");
    assertThat(body.get("errors").findValuesAsString("field")).containsExactly(field);
    assertThat(body.get("errors").get(0).get("message").asString()).contains(message);
  }
}
