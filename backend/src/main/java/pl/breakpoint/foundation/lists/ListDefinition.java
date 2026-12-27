package pl.breakpoint.foundation.lists;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.MultiValueMap;
import pl.breakpoint.foundation.InvalidFieldsException;

/**
 * What one list allows. A module declares its sort fields and filters, everything else is refused.
 * The parameters are {@code page} (from 0), {@code size} (1 to 100, else 20), {@code sort} as
 * {@code field,asc} or {@code field,desc}, and the filters by their names. A blank value is the
 * same as none.
 */
public final class ListDefinition<T> {

  private static final int DEFAULT_SIZE = 20;
  private static final int MAX_SIZE = 100;
  private static final int MAX_PAGE = 1_000_000;

  private final Map<String, String> sortFields;
  private final String defaultSort;
  private final Map<String, ListFilter<T>> filters;

  /**
   * @param sortFields name in the API to attribute of the entity
   * @param defaultSort the name used when the request has no {@code sort}
   * @param filters name of the query parameter to filter
   */
  public ListDefinition(
      Map<String, String> sortFields, String defaultSort, Map<String, ListFilter<T>> filters) {
    this.sortFields = Map.copyOf(sortFields);
    this.defaultSort = defaultSort;
    this.filters = Map.copyOf(filters);
  }

  /**
   * @throws InvalidFieldsException for an unknown parameter or a wrong value, naming it
   */
  public ListQuery<T> read(MultiValueMap<String, String> parameters) {
    int page = 0;
    int size = DEFAULT_SIZE;
    Sort sort = sortBy(sortFields.get(defaultSort), Sort.Direction.ASC);
    List<Specification<T>> conditions = new ArrayList<>();
    for (var parameter : parameters.entrySet()) {
      String name = parameter.getKey();
      String value = single(name, parameter.getValue());
      if (value.isBlank() && isKnown(name)) {
        continue;
      }
      switch (name) {
        case "page" -> page = number(name, value, 0, MAX_PAGE);
        case "size" -> size = number(name, value, 1, MAX_SIZE);
        case "sort" -> sort = sortOf(value);
        default -> addCondition(conditions, name, value);
      }
    }
    return new ListQuery<>(Specification.allOf(conditions), PageRequest.of(page, size, sort));
  }

  private void addCondition(List<Specification<T>> conditions, String name, String value) {
    ListFilter<T> filter = filters.get(name);
    if (filter == null) {
      throw new InvalidFieldsException(name, "Nieznany parametr.");
    }
    try {
      conditions.add(filter.matching(value.strip()));
    } catch (IllegalArgumentException wrong) {
      throw invalid(name);
    }
  }

  private boolean isKnown(String name) {
    return name.equals("page")
        || name.equals("size")
        || name.equals("sort")
        || filters.containsKey(name);
  }

  private Sort sortOf(String value) {
    String[] parts = value.split(",", -1);
    String field = sortFields.get(parts[0]);
    if (parts.length != 2 || field == null) {
      throw invalid("sort");
    }
    return switch (parts[1]) {
      case "asc" -> sortBy(field, Sort.Direction.ASC);
      case "desc" -> sortBy(field, Sort.Direction.DESC);
      default -> throw invalid("sort");
    };
  }

  // The id keeps the order the same from page to page.
  private static Sort sortBy(String field, Sort.Direction direction) {
    return Sort.by(direction, field).and(Sort.by("id"));
  }

  private static String single(String name, List<String> values) {
    if (values.size() != 1) {
      throw invalid(name);
    }
    return values.getFirst();
  }

  private static int number(String name, String value, int min, int max) {
    try {
      int number = Integer.parseInt(value);
      if (number >= min && number <= max) {
        return number;
      }
    } catch (NumberFormatException notANumber) {
      throw invalid(name);
    }
    throw invalid(name);
  }

  private static InvalidFieldsException invalid(String name) {
    return new InvalidFieldsException(name, "Nieprawidłowa wartość.");
  }
}
