package pl.breakpoint.catalog;

import static pl.breakpoint.foundation.Permission.CATALOG_MANAGE;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import pl.breakpoint.foundation.RequiresPermission;

@RestController
@RequestMapping("/api/v1/categories")
class CategoryController {

  private final CategoryService categories;

  CategoryController(CategoryService categories) {
    this.categories = categories;
  }

  @RequiresPermission(CATALOG_MANAGE)
  @GetMapping
  List<CategoryResponse> all() {
    return categories.all();
  }

  @RequiresPermission(CATALOG_MANAGE)
  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  CategoryResponse add(@Valid @RequestBody CategoryRequest request) {
    return categories.add(request);
  }
}
