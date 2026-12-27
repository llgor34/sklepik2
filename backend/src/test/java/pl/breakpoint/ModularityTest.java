package pl.breakpoint;

import static org.assertj.core.api.Assertions.assertThat;

import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

class ModularityTest {

  private final ApplicationModules modules = ApplicationModules.of(BreakPointApplication.class);

  @Test
  void shouldPassVerification_whenModuleBoundariesAreRespected() {
    modules.verify();
  }

  @Test
  void shouldDetectOneModulePerArea_whenApplicationIsScanned() {
    assertThat(modules.stream().map(module -> module.getIdentifier().toString()))
        .containsExactlyInAnyOrder("foundation", "catalog", "sales", "analytics", "orders");
  }

  @Test
  void shouldAllowTheSharedPackages_whenAModuleUsesContractsAndValues() {
    assertThat(violationsWith("ContractUsingFixture")).isEmpty();
  }

  @Test
  void shouldReportIt_whenAModuleUsesTheInsideOfFoundation() {
    assertThat(violationsWith("InternalUsingFixture")).contains("InternalUsingFixture");
  }

  // The application's own classes and one fixture from the test sources.
  private static String violationsWith(String fixture) {
    ImportOption mainAndFixture =
        location -> !location.contains("/test-classes/") || location.contains(fixture);
    var violations =
        ApplicationModules.of(BreakPointApplication.class, mainAndFixture).detectViolations();
    return violations.hasViolations() ? violations.getMessage() : "";
  }
}
