package pl.breakpoint.catalog;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

/** {@link JpaSpecificationExecutor} is what the shared list needs. */
interface ProductRepository
    extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {

  @Override
  @EntityGraph(attributePaths = "category")
  Page<Product> findAll(Specification<Product> filter, Pageable page);

  @Override
  @EntityGraph(attributePaths = "category")
  List<Product> findAll(Specification<Product> filter, Sort sort);

  Optional<Product> findByCode(String code);
}
