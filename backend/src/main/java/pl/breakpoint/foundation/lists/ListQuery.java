package pl.breakpoint.foundation.lists;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

/** What to ask the repository for: {@code repository.findAll(query.filter(), query.page())}. */
public record ListQuery<T>(Specification<T> filter, Pageable page) {}
