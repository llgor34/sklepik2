package pl.breakpoint.foundation.lists;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.From;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.util.Arrays;
import org.springframework.data.jpa.domain.Specification;

/**
 * The usual filters. A field is an attribute of the entity; {@code category.id} reaches into an
 * association, with a left join: a row with an empty association can still match another field.
 * Upper and lower case are equal through the column collation.
 */
public final class Filters {

  private static final char ESCAPE = '\\';
  private static final int MAX_TEXT = 100;

  private Filters() {}

  /** Any of the fields contains the text; {@code %} and {@code _} mean themselves. */
  public static <T> ListFilter<T> contains(String... fields) {
    return text -> {
      if (text.length() > MAX_TEXT) {
        throw new IllegalArgumentException("Text is too long");
      }
      return containing(text, fields);
    };
  }

  /** The same condition, for a search outside a list. */
  public static <T> Specification<T> containing(String text, String... fields) {
    String pattern = "%" + escaped(text) + "%";
    return (root, query, builder) ->
        builder.or(
            Arrays.stream(fields)
                .map(field -> like(builder, path(root, field), pattern))
                .toArray(Predicate[]::new));
  }

  /** The field is exactly this value. */
  public static <T> Specification<T> is(String field, Object value) {
    return (root, query, builder) -> builder.equal(path(root, field), value);
  }

  public static <T> ListFilter<T> id(String field) {
    return text -> is(field, Long.valueOf(text));
  }

  /** {@code true} or {@code false}, nothing else. */
  public static <T> ListFilter<T> flag(String field) {
    return text -> {
      if (!text.equals("true") && !text.equals("false")) {
        throw new IllegalArgumentException("Not true or false");
      }
      return is(field, Boolean.valueOf(text));
    };
  }

  /** One constant of an enum, by its name. */
  public static <T, E extends Enum<E>> ListFilter<T> oneOf(String field, Class<E> values) {
    return text -> is(field, Enum.valueOf(values, text));
  }

  private static Predicate like(CriteriaBuilder builder, Path<String> path, String pattern) {
    return builder.like(path, pattern, ESCAPE);
  }

  private static String escaped(String text) {
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
  }

  private static <Y> Path<Y> path(Root<?> root, String field) {
    String[] steps = field.split("\\.");
    From<?, ?> from = root;
    for (int i = 0; i < steps.length - 1; i++) {
      from = leftJoin(from, steps[i]);
    }
    return from.get(steps[steps.length - 1]);
  }

  // One join for each association, however many conditions of a query reach into it.
  private static From<?, ?> leftJoin(From<?, ?> from, String association) {
    for (var join : from.getJoins()) {
      if (join.getJoinType() == JoinType.LEFT
          && join.getAttribute().getName().equals(association)) {
        return join;
      }
    }
    return from.join(association, JoinType.LEFT);
  }
}
