package pl.breakpoint.foundation.lists;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import pl.breakpoint.foundation.InvalidField;
import pl.breakpoint.foundation.InvalidFieldsException;

class ListDefinitionTest {

  private final ListDefinition<Object> list =
      new ListDefinition<>(
          Map.of("name", "label"), "name", Map.of("kind", value -> Specification.unrestricted()));

  private static MultiValueMap<String, String> parameters(String name, String value) {
    var parameters = new LinkedMultiValueMap<String, String>();
    parameters.add(name, value);
    return parameters;
  }

  @Test
  void shouldGiveTheFirstPageOfTwentyInTheDefaultOrder_whenNothingIsAsked() {
    var query = list.read(new LinkedMultiValueMap<>());

    assertThat(query.page().getPageNumber()).isZero();
    assertThat(query.page().getPageSize()).isEqualTo(20);
    assertThat(query.page().getSort())
        .containsExactly(Sort.Order.asc("label"), Sort.Order.asc("id"));
  }

  @Test
  void shouldSortByTheAttributeAndThenTheId_whenSortedDescending() {
    var query = list.read(parameters("sort", "name,desc"));

    assertThat(query.page().getSort())
        .containsExactly(Sort.Order.desc("label"), Sort.Order.asc("id"));
  }

  @Test
  void shouldNameTheParameter_whenAFilterIsNotDeclared() {
    assertThatThrownBy(() -> list.read(parameters("owner", "1")))
        .isInstanceOfSatisfying(
            InvalidFieldsException.class,
            error ->
                assertThat(error.fields())
                    .containsExactly(new InvalidField("owner", "Nieznany parametr.")));
  }

  @Test
  void shouldNameTheParameter_whenTheAttributeIsUsedInsteadOfTheApiName() {
    assertThatThrownBy(() -> list.read(parameters("sort", "label,asc")))
        .isInstanceOf(InvalidFieldsException.class);
  }

  @Test
  void shouldIgnoreABlankPageSizeAndSort_likeABlankFilter() {
    var blank = new LinkedMultiValueMap<String, String>();
    blank.add("page", "");
    blank.add("size", " ");
    blank.add("sort", "");

    var query = list.read(blank);

    assertThat(query.page().getPageNumber()).isZero();
    assertThat(query.page().getPageSize()).isEqualTo(20);
    assertThat(query.page().getSort())
        .containsExactly(Sort.Order.asc("label"), Sort.Order.asc("id"));
  }
}
