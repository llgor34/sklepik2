package pl.breakpoint.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static pl.breakpoint.catalog.ProductApiTest.assertFieldError;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import tools.jackson.databind.JsonNode;

/** The shared list as products use it: pages, sorting and filters. */
class ProductListTest extends CatalogIntegrationTest {

  private long sauces;
  private long drinks;

  @BeforeEach
  void addProducts() throws Exception {
    sauces = category("Sosy");
    drinks = category("Napoje");
    added(product("Łosoś", "c1", sauces).put("price", 300).put("stock", 5));
    added(product("cola 100%", "c2", drinks).put("price", 100).put("stock", -1));
    added(product("Lody", "a_3", drinks).put("price", 200).put("stock", 5));
    added(product("Ketchup", "k4", sauces).put("unit", "G").putNull("price").put("stock", 900));
  }

  private JsonNode list(String name, String value) throws Exception {
    return json(send(get(PRODUCTS).param(name, value)));
  }

  private static List<String> names(JsonNode page) {
    return page.get("items").findValuesAsString("name").stream()
        .filter(name -> !name.equals("Sosy") && !name.equals("Napoje"))
        .toList();
  }

  @Test
  void shouldSortByNameAsInPolish_whenNothingIsAsked() throws Exception {
    JsonNode page = json(read(PRODUCTS));

    assertThat(names(page)).containsExactly("cola 100%", "Ketchup", "Lody", "Łosoś");
    assertThat(page.get("page").asInt()).isZero();
    assertThat(page.get("size").asInt()).isEqualTo(20);
    assertThat(page.get("total").asInt()).isEqualTo(4);
  }

  @ParameterizedTest
  @CsvSource(
      delimiter = ';',
      value = {
        "name,desc; Łosoś|Lody|Ketchup|cola 100%",
        "code,asc; Lody|Łosoś|cola 100%|Ketchup",
        // Equal values keep the order of their ids.
        "category,asc; cola 100%|Lody|Łosoś|Ketchup",
        "category,desc; Łosoś|Ketchup|cola 100%|Lody",
        "stock,asc; cola 100%|Łosoś|Lody|Ketchup",
        "price,asc; Ketchup|cola 100%|Lody|Łosoś",
      })
  void shouldSort_byEveryAllowedField(String sort, String expected) throws Exception {
    assertThat(names(list("sort", sort))).containsExactly(expected.split("\\|"));
  }

  @ParameterizedTest
  @CsvSource(
      delimiter = ';',
      value = {
        "search; ło; Łosoś",
        "search; LO; Lody",
        "search; k4; Ketchup",
        "search; %; cola 100%",
        "search; _; Lody",
        "search; \\; ''",
        "search; ' '; cola 100%|Ketchup|Lody|Łosoś",
        "unit; G; Ketchup",
        "active; true; cola 100%|Ketchup|Lody|Łosoś",
        "active; false; ''",
      })
  void shouldFilter(String parameter, String value, String expected) throws Exception {
    String[] names = expected.isEmpty() ? new String[0] : expected.split("\\|");

    assertThat(names(list(parameter, value))).containsExactly(names);
  }

  @Test
  void shouldApplyAllFiltersTogether_whenSeveralAreGiven() throws Exception {
    JsonNode page =
        json(
            send(
                get(PRODUCTS)
                    .param("categoryId", String.valueOf(drinks))
                    .param("search", "o")
                    .param("sort", "price,desc")));

    assertThat(names(page)).containsExactly("Lody", "cola 100%");
    assertThat(page.get("total").asInt()).isEqualTo(2);
  }

  @Test
  void shouldGiveThePageAsked_andTheTotalOfAll() throws Exception {
    JsonNode page = json(read(PRODUCTS + "?page=1&size=3"));

    assertThat(names(page)).containsExactly("Łosoś");
    assertThat(page.get("page").asInt()).isEqualTo(1);
    assertThat(page.get("size").asInt()).isEqualTo(3);
    assertThat(page.get("total").asInt()).isEqualTo(4);
    assertThat(names(json(read(PRODUCTS + "?page=7")))).isEmpty();
    assertThat(json(read(PRODUCTS + "?size=100")).get("size").asInt()).isEqualTo(100);
  }

  @ParameterizedTest
  @CsvSource(
      delimiter = ';',
      value = {
        "size; 101",
        "size; 0",
        "size; x",
        "page; -1",
        "page; 1000001",
        "page; 99999999999",
        "sort; cost,asc",
        "sort; createdAt,asc",
        "sort; name",
        "sort; name,up",
        "sort; name,asc,code",
        "categoryId; x",
        "unit; KG",
        "active; yes",
        "version; 1",
      })
  void shouldNameTheParameter_whenItIsNotAllowed(String parameter, String value) throws Exception {
    assertFieldError(send(get(PRODUCTS).param(parameter, value)), parameter, "");
  }

  @Test
  void shouldNameTheParameter_whenItIsRepeatedOrTooLong() throws Exception {
    assertFieldError(read(PRODUCTS + "?page=0&page=1"), "page", "");
    assertFieldError(send(get(PRODUCTS).param("search", "a".repeat(101))), "search", "");
  }
}
