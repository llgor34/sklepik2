package pl.breakpoint.catalog;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.breakpoint.foundation.InvalidFieldsException;

@Service
@Transactional
class CategoryService {

  private final CategoryRepository categories;

  CategoryService(CategoryRepository categories) {
    this.categories = categories;
  }

  @Transactional(readOnly = true)
  List<CategoryResponse> all() {
    return categories.findAllByOrderByNameAsc().stream().map(CategoryResponse::of).toList();
  }

  CategoryResponse add(CategoryRequest request) {
    var taken = new InvalidFieldsException("name", "Taka kategoria już jest.");
    if (categories.findByName(request.name()).isPresent()) {
      throw taken;
    }
    Category category = new Category(request.name());
    Duplicates.refuse("uk_catalog_category_name", taken, () -> categories.saveAndFlush(category));
    return CategoryResponse.of(category);
  }
}
