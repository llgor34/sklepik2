package pl.breakpoint.foundation.values;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.OptionalInt;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

class QuantityTest {

  private final JsonMapper json = JsonMapper.shared();

  @Test
  void shouldBeEqual_whenOnlyTheTrailingZerosDiffer() {
    assertThat(Quantity.of("1.5")).isEqualTo(Quantity.of("1.500")).isEqualTo(Quantity.of("1.5000"));
  }

  @Test
  void shouldCalculate_whenQuantitiesAreCombined() {
    assertThat(Quantity.of("0.250").plus(Quantity.of("1"))).isEqualTo(Quantity.of("1.25"));
    assertThat(Quantity.of("1").minus(Quantity.of("1.001"))).isEqualTo(Quantity.of("-0.001"));
    assertThat(Quantity.of("0.333").times(3)).isEqualTo(Quantity.of("0.999"));
  }

  @ParameterizedTest
  @ValueSource(strings = {"0.0001", "1000000000000", "1e1000000000"})
  void shouldRefuseIt_whenItHasTooManyPlaces(String text) {
    assertThatThrownBy(() -> Quantity.of(text)).isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void shouldTakeTheLargestValue_whenItHasTwelveDigits() {
    assertThat(Quantity.of("999999999999.999").isPositive()).isTrue();
    assertThat(Quantity.ZERO.isPositive()).isFalse();
  }

  @Test
  void shouldBeADecimalNumber_whenWrittenToAndReadFromJson() {
    assertThat(json.writeValueAsString(Quantity.of("1.5"))).isEqualTo("1.500");
    assertThat(json.readValue("0.125", Quantity.class)).isEqualTo(Quantity.of("0.125"));
  }

  @Test
  void shouldHaveTheRatesOfTheSpec_whenTaxRatesAreListed() {
    assertThat(TaxRate.values())
        .extracting(TaxRate::percent)
        .containsExactly(
            OptionalInt.of(23),
            OptionalInt.of(8),
            OptionalInt.of(5),
            OptionalInt.of(0),
            OptionalInt.empty());
  }
}
