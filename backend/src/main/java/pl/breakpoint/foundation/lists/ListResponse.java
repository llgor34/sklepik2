package pl.breakpoint.foundation.lists;

import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/** The JSON of every list: one page, counted from 0, and how many entries there are in all. */
public record ListResponse<T>(List<T> items, int page, int size, long total) {

  public static <E, T> ListResponse<T> of(Page<E> found, Function<E, T> item) {
    return new ListResponse<>(
        found.stream().map(item).toList(),
        found.getNumber(),
        found.getSize(),
        found.getTotalElements());
  }
}
