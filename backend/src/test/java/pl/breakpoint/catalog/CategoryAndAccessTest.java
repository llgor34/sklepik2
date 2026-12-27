package pl.breakpoint.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static pl.breakpoint.catalog.ProductApiTest.assertFieldError;

import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;

class CategoryAndAccessTest extends CatalogIntegrationTest {

  @Test
  void shouldListCategoriesInPolishOrder_whenSomeWereAdded() throws Exception {
    Stream.of("Łakocie", "Mięso", "Lody").forEach(this::addCategory);

    JsonNode all = json(read(CATEGORIES));

    assertThat(all.findValuesAsString("name")).containsExactly("Lody", "Łakocie", "Mięso");
  }

  @Test
  void shouldNameTheNameField_whenTheCategoryExistsInAnyCase() throws Exception {
    category("Sosy");

    assertFieldError(create(CATEGORIES, object().put("name", "SOSY")), "name", "już jest");
  }

  @Test
  void shouldNameTheNameField_whenTwoPeopleAddTheCategoryAtTheSameMoment() throws Exception {
    String other =
        "INSERT INTO catalog_category (version, created_at, updated_at, name)"
            + " VALUES (0, NOW(6), NOW(6), 'Sosy')";

    var result = whileUncommitted(other, () -> create(CATEGORIES, object().put("name", "sosy")));

    assertFieldError(result, "name", "już jest");
  }

  @Test
  void shouldNameTheNameField_whenItIsBlankOrTooLong() throws Exception {
    assertFieldError(create(CATEGORIES, object().put("name", " ")), "name", "wymagane");
    assertFieldError(create(CATEGORIES, object().put("name", "a".repeat(101))), "name", "Najwyżej");
  }

  @ParameterizedTest
  @MethodSource("endpoints")
  void shouldRefuse_whenThePermissionToManageTheCatalogIsMissing(
      MockHttpServletRequestBuilder request) throws Exception {
    var cashier = user("cashier").authorities(new SimpleGrantedAuthority("SALE_CREATE"));

    var result = mvc.perform(request.with(cashier)).andReturn();

    assertThat(status(result)).isEqualTo(403);
  }

  @ParameterizedTest
  @MethodSource("endpoints")
  void shouldRefuse_whenNobodyIsLoggedIn(MockHttpServletRequestBuilder request) throws Exception {
    assertThat(status(mvc.perform(request).andReturn())).isEqualTo(401);
  }

  static Stream<MockHttpServletRequestBuilder> endpoints() {
    long id = 1;
    String product = product("X", "1", id).put("version", 0).toString();
    return Stream.of(
        get(PRODUCTS),
        get(PRODUCTS + "/1"),
        get(CATEGORIES),
        json(post(PRODUCTS), product),
        json(put(PRODUCTS + "/1"), product),
        json(put(PRODUCTS + "/1/active"), "{\"active\": false}"),
        json(post(CATEGORIES), "{\"name\": \"X\"}"));
  }

  private static MockHttpServletRequestBuilder json(
      MockHttpServletRequestBuilder request, String body) {
    return request.contentType(MediaType.APPLICATION_JSON).content(body);
  }

  private void addCategory(String name) {
    try {
      category(name);
    } catch (Exception failed) {
      throw new AssertionError(failed);
    }
  }
}
