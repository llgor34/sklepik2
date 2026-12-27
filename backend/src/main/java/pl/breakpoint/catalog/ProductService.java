package pl.breakpoint.catalog;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.breakpoint.foundation.InvalidFieldsException;
import pl.breakpoint.foundation.StaleVersionException;
import pl.breakpoint.foundation.contracts.ItemNotFoundException;
import pl.breakpoint.foundation.lists.ListQuery;
import pl.breakpoint.foundation.lists.ListResponse;

@Service
@Transactional
class ProductService {

  private static final String CODE_CONSTRAINT = "uk_catalog_product_code";

  private final ProductRepository products;
  private final CategoryRepository categories;

  ProductService(ProductRepository products, CategoryRepository categories) {
    this.products = products;
    this.categories = categories;
  }

  @Transactional(readOnly = true)
  ListResponse<ProductResponse> find(ListQuery<Product> query) {
    return ListResponse.of(products.findAll(query.filter(), query.page()), ProductResponse::of);
  }

  @Transactional(readOnly = true)
  ProductResponse get(long id) {
    return ProductResponse.of(existing(id));
  }

  ProductResponse add(ProductRequest request) {
    ProductChecks.check(request);
    if (products.findByCode(request.code()).isPresent()) {
      throw codeTaken();
    }
    Product product = new Product(details(request));
    Duplicates.refuse(CODE_CONSTRAINT, codeTaken(), () -> products.saveAndFlush(product));
    return ProductResponse.of(product);
  }

  /**
   * @throws StaleVersionException when somebody, or a sale, changed the product since it was read
   */
  ProductResponse change(long id, ProductRequest request) {
    if (request.version() == null) {
      throw new InvalidFieldsException("version", "Pole jest wymagane.");
    }
    ProductChecks.check(request);
    Product product = existing(id);
    if (product.version() != request.version()) {
      throw new StaleVersionException();
    }
    if (products.findByCode(request.code()).filter(other -> other != product).isPresent()) {
      throw codeTaken();
    }
    product.change(details(request));
    // Written now, so that the answer has the new version.
    Duplicates.refuse(CODE_CONSTRAINT, codeTaken(), products::flush);
    return ProductResponse.of(product);
  }

  ProductResponse setActive(long id, boolean active) {
    Product product = existing(id);
    product.setActive(active);
    products.flush();
    return ProductResponse.of(product);
  }

  private Product existing(long id) {
    return products.findById(id).orElseThrow(ItemNotFoundException::new);
  }

  private Product.Details details(ProductRequest request) {
    Category category =
        categories
            .findById(request.categoryId())
            .orElseThrow(
                () -> new InvalidFieldsException("categoryId", "Wybierz kategorię z listy."));
    var amounts =
        new Product.Amounts(
            request.unit(),
            request.price(),
            request.cost(),
            request.stock(),
            request.lowStockLimit());
    return new Product.Details(
        request.name(), request.code(), category, request.taxRate(), amounts);
  }

  private static InvalidFieldsException codeTaken() {
    return new InvalidFieldsException("code", "Ten kod ma już inny produkt.");
  }
}
