package pl.breakpoint;

import static org.assertj.core.api.Assertions.assertThat;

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
}
