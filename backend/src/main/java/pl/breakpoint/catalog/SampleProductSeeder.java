package pl.breakpoint.catalog;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import pl.breakpoint.foundation.contracts.SampleProducts;

/** Dev only: fills an empty catalog, so that sample articles and test sales fit real products. */
@Component
@Profile("dev & !prod")
class SampleProductSeeder implements ApplicationRunner {

  private final ProductRepository products;
  private final CategoryRepository categories;
  private final SampleProducts samples;

  SampleProductSeeder(
      ProductRepository products, CategoryRepository categories, SampleProducts samples) {
    this.products = products;
    this.categories = categories;
    this.samples = samples;
  }

  @Override
  @Transactional
  public void run(ApplicationArguments arguments) {
    if (products.count() == 0) {
      samples.all().forEach(this::add);
    }
  }

  private void add(SampleProducts.Sample sample) {
    String name = sample.info().item().category();
    Category category =
        categories.findByName(name).orElseGet(() -> categories.save(new Category(name)));
    var amounts =
        new Product.Amounts(
            sample.info().unit(),
            sample.info().price().orElse(null),
            sample.cost(),
            sample.stock(),
            null);
    products.save(
        new Product(
            new Product.Details(
                sample.info().item().name(),
                sample.info().code(),
                category,
                sample.taxRate(),
                amounts)));
  }
}
