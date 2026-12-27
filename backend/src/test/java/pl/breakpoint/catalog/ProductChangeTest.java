package pl.breakpoint.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static pl.breakpoint.catalog.ProductApiTest.assertFieldError;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** Changing and deactivating: nobody overwrites what somebody else saved. */
class ProductChangeTest extends CatalogIntegrationTest {

  private long sauces;
  private long id;

  @BeforeEach
  void addProduct() throws Exception {
    sauces = category("Sosy");
    id = added(product("Bułka", "bun", sauces)).get("id").asLong();
  }

  private ObjectNode change(long version) {
    return product("Kajzerka", "bun", sauces).put("version", version);
  }

  private MvcResult save(ObjectNode body) throws Exception {
    return replace(PRODUCTS + "/" + id, body);
  }

  private JsonNode stored() throws Exception {
    return json(read(PRODUCTS + "/" + id));
  }

  @Test
  void shouldSaveAndGiveANewVersion_whenTheVersionIsCurrent() throws Exception {
    MvcResult result = save(change(0).put("code", "BUN"));

    assertThat(status(result)).isEqualTo(200);
    assertThat(json(result).get("name").asString()).isEqualTo("Kajzerka");
    assertThat(json(result).get("code").asString()).isEqualTo("BUN");
    assertThat(json(result).get("version").asLong()).isEqualTo(1);
    assertThat(stored()).isEqualTo(json(result));
  }

  @Test
  void shouldAnswerConflict_whenSomebodyElseSavedMeanwhile() throws Exception {
    save(change(0));

    MvcResult result = save(change(0).put("name", "Stara"));

    assertConflict(result);
    assertThat(stored().get("name").asString()).isEqualTo("Kajzerka");
  }

  // As a sale will do it: the stock goes down and the version up.
  @Test
  void shouldNotOverwriteTheStock_whenItChangedSinceItWasRead() throws Exception {
    jdbc.update("UPDATE catalog_product SET stock = stock - 3, version = version + 1");

    assertConflict(save(change(0)));
    assertThat(stored().get("stock").asDecimal()).isEqualByComparingTo("7");
  }

  @Test
  void shouldAnswerConflict_whenTwoSavesHappenAtTheSameMoment() throws Exception {
    String other = "UPDATE catalog_product SET name = 'Pierwsza', version = version + 1";

    MvcResult result = whileUncommitted(other, () -> save(change(0)));

    assertConflict(result);
    assertThat(stored().get("name").asString()).isEqualTo("Pierwsza");
  }

  @Test
  void shouldNameTheVersionField_whenItIsMissing() throws Exception {
    assertFieldError(save(product("X", "bun", sauces)), "version", "wymagane");
  }

  @Test
  void shouldNameTheCodeField_whenAnotherProductHasTheCode() throws Exception {
    added(product("Parówka", "sausage", sauces));

    assertFieldError(save(change(0).put("code", "Sausage")), "code", "inny produkt");
    assertThat(stored().get("code").asString()).isEqualTo("bun");
  }

  @Test
  void shouldCheckTheRulesAgain_whenTheUnitChanges() throws Exception {
    assertFieldError(save(change(0).put("unit", "G")), "price", "nie ma ceny");

    assertThat(status(save(change(0).put("unit", "G").putNull("price")))).isEqualTo(200);
  }

  @Test
  void shouldAnswerNotFound_whenTheProductDoesNotExist() throws Exception {
    assertThat(status(replace(PRODUCTS + "/999999", change(0)))).isEqualTo(404);
    assertThat(status(replace(PRODUCTS + "/999999/active", object().put("active", false))))
        .isEqualTo(404);
  }

  @Test
  void shouldDeactivateAndActivate_withoutAVersion() throws Exception {
    String url = PRODUCTS + "/" + id + "/active";

    JsonNode off = json(replace(url, object().put("active", false)));
    JsonNode again = json(replace(url, object().put("active", false)));
    JsonNode on = json(replace(url, object().put("active", true)));

    assertThat(off.get("active").asBoolean()).isFalse();
    assertThat(off.get("version").asLong()).isEqualTo(1);
    assertThat(again.get("version").asLong()).isEqualTo(1);
    assertThat(on.get("active").asBoolean()).isTrue();
    assertThat(on.get("version").asLong()).isEqualTo(2);
  }

  @Test
  void shouldKeepTheProductInactive_whenItIsEdited() throws Exception {
    replace(PRODUCTS + "/" + id + "/active", object().put("active", false));

    assertThat(json(save(change(1))).get("active").asBoolean()).isFalse();
  }

  @Test
  void shouldAnswerConflict_whenAnEditWasOpenDuringTheDeactivation() throws Exception {
    replace(PRODUCTS + "/" + id + "/active", object().put("active", false));

    assertConflict(save(change(0)));
  }

  @Test
  void shouldNameTheActiveField_whenItIsMissing() throws Exception {
    assertFieldError(replace(PRODUCTS + "/" + id + "/active", object()), "active", "wymagane");
  }

  private static void assertConflict(MvcResult result) throws Exception {
    assertThat(status(result)).isEqualTo(409);
    assertThat(json(result).get("code").asString()).isEqualTo("CONFLICT");
    assertThat(json(result).get("detail").asString()).contains("Ktoś inny zmienił te dane");
  }
}
