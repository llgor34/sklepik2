package pl.breakpoint.catalog;

import static pl.breakpoint.foundation.Permission.CATALOG_MANAGE;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import pl.breakpoint.foundation.RequiresPermission;
import pl.breakpoint.foundation.lists.ListResponse;

@RestController
@RequestMapping("/api/v1/products")
class ProductController {

  private final ProductService products;

  ProductController(ProductService products) {
    this.products = products;
  }

  @RequiresPermission(CATALOG_MANAGE)
  @GetMapping
  ListResponse<ProductResponse> find(@RequestParam MultiValueMap<String, String> parameters) {
    return products.find(ProductList.DEFINITION.read(parameters));
  }

  @RequiresPermission(CATALOG_MANAGE)
  @GetMapping("/{id}")
  ProductResponse get(@PathVariable long id) {
    return products.get(id);
  }

  @RequiresPermission(CATALOG_MANAGE)
  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  ProductResponse add(@Valid @RequestBody ProductRequest request) {
    return products.add(request);
  }

  @RequiresPermission(CATALOG_MANAGE)
  @PutMapping("/{id}")
  ProductResponse change(@PathVariable long id, @Valid @RequestBody ProductRequest request) {
    return products.change(id, request);
  }

  /** Apart from the form: deactivating and undoing it need no version. */
  @RequiresPermission(CATALOG_MANAGE)
  @PutMapping("/{id}/active")
  ProductResponse setActive(@PathVariable long id, @Valid @RequestBody ActiveRequest request) {
    return products.setActive(id, request.active());
  }
}
