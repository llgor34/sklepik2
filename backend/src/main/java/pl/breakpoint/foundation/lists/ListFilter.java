package pl.breakpoint.foundation.lists;

import org.springframework.data.jpa.domain.Specification;

/** Turns the text of one query parameter into a condition. See {@link Filters}. */
@FunctionalInterface
public interface ListFilter<T> {

  /**
   * @param value never blank
   * @throws IllegalArgumentException when the value does not fit the filter
   */
  Specification<T> matching(String value);
}
