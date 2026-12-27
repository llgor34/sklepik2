package pl.breakpoint.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.StandardEnvironment;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mariadb.MariaDBContainer;
import pl.breakpoint.BreakPointApplication;
import pl.breakpoint.MariaDbContainer;
import pl.breakpoint.TestSecrets;
import pl.breakpoint.foundation.contracts.ArticleLookup;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.ProductInfo;
import pl.breakpoint.foundation.contracts.ProductLookup;
import pl.breakpoint.foundation.values.Money;

@Testcontainers
class SampleProductSeederTest {

  @Container static final MariaDBContainer DATABASE = MariaDbContainer.create();

  // In order: an empty catalog stays empty without dev, is filled once by dev.
  @Test
  void shouldFillAnEmptyCatalogOnce_onlyInDev() {
    for (String profile : List.of("test", "prod", "dev,prod")) {
      try (ConfigurableApplicationContext context = start(profile)) {
        assertThat(context.getBean(ProductLookup.class).findByName("")).isEmpty();
      }
    }
    try (ConfigurableApplicationContext context = start("dev")) {
      assertSamples(context);
    }
    try (ConfigurableApplicationContext context = start("dev")) {
      assertSamples(context);
    }
  }

  private static void assertSamples(ConfigurableApplicationContext context) {
    List<ProductInfo> products = context.getBean(ProductLookup.class).findByName("");
    assertThat(products)
        .extracting(ProductInfo::code)
        .containsExactly(
            "5900000000101",
            "5900000000102",
            "5900000000103",
            "5900000000104",
            "5900000000105",
            "5900000000106",
            "5900000000107");
    // The sample articles find their ingredients in the real table: two buns and two sausages.
    var hotDog = context.getBean(ArticleLookup.class).price(new ChosenItem(1, 2, List.of()));
    assertThat(hotDog.pricing().estimatedCost()).isEqualTo(Money.of(360));
    assertThat(hotDog.stock().portions()).hasSize(2);
  }

  private static ConfigurableApplicationContext start(String profiles) {
    // Without the machine's variables, so that SPRING_PROFILES_ACTIVE cannot leak in.
    StandardEnvironment environment = new StandardEnvironment();
    environment.getPropertySources().remove("systemEnvironment");
    return new SpringApplicationBuilder(BreakPointApplication.class)
        .environment(environment)
        .properties("server.port=0")
        .run(
            "--spring.profiles.active=" + profiles,
            "--MARIADB_HOST=" + DATABASE.getHost(),
            "--MARIADB_PORT=" + DATABASE.getFirstMappedPort(),
            "--MARIADB_DATABASE=" + DATABASE.getDatabaseName(),
            "--MARIADB_USER=" + DATABASE.getUsername(),
            "--MARIADB_PASSWORD=" + DATABASE.getPassword(),
            "--BREAKPOINT_JWT_KEY=" + TestSecrets.JWT_KEY,
            "--BREAKPOINT_ADMIN_USERNAME=" + TestSecrets.ADMIN_USERNAME,
            "--BREAKPOINT_ADMIN_PASSWORD=" + TestSecrets.ADMIN_PASSWORD);
  }
}
