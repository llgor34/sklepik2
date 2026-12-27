package pl.breakpoint.foundation.values;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;

import java.math.BigDecimal;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

class MoneyTest {

  private final JsonMapper json = JsonMapper.shared();

  @Test
  void shouldAddSubtractAndMultiply_whenAmountsAreWholeGrosze() {
    assertThat(Money.of(150).plus(Money.of(250))).isEqualTo(Money.of(400));
    assertThat(Money.of(150).minus(Money.of(250))).isEqualTo(Money.of(-100));
    assertThat(Money.of(150).times(3)).isEqualTo(Money.of(450));
    assertThat(Money.of(150).times(0)).isEqualTo(Money.ZERO);
  }

  @ParameterizedTest
  @CsvSource({"1, 0.5, 1", "3, 0.5, 2", "1, 0.499, 0", "999, 0.001, 1", "-1, 0.5, -1"})
  void shouldRoundHalfUp_whenAResultHasAFractionOfAGrosz(long grosze, String factor, long result) {
    assertThat(Money.of(grosze).times(new BigDecimal(factor))).isEqualTo(Money.of(result));
    assertThat(Money.of(grosze).times(Quantity.of(factor))).isEqualTo(Money.of(result));
  }

  @Test
  void shouldTakeAPercentage_whenItIsAskedFor() {
    assertThat(Money.of(705).percent(10)).isEqualTo(Money.of(71));
    assertThat(Money.of(700).percent(100)).isEqualTo(Money.of(700));
  }

  @Test
  void shouldFail_whenAResultDoesNotFit() {
    Money most = Money.of(Long.MAX_VALUE);

    assertThatThrownBy(() -> most.plus(Money.of(1))).isInstanceOf(ArithmeticException.class);
    assertThatThrownBy(() -> Money.of(Long.MIN_VALUE).minus(Money.of(1)))
        .isInstanceOf(ArithmeticException.class);
    assertThatThrownBy(() -> most.times(2)).isInstanceOf(ArithmeticException.class);
    assertThatThrownBy(() -> most.times(new BigDecimal("1.5")))
        .isInstanceOf(ArithmeticException.class);
  }

  // Expanding such a number would take gigabytes of memory.
  @Test
  void shouldFailAtOnce_whenTheFactorHasAHugeExponent() {
    assertTimeoutPreemptively(
        Duration.ofSeconds(2),
        () -> {
          assertThatThrownBy(() -> Money.of(1).times(new BigDecimal("1e1000000000")))
              .isInstanceOf(ArithmeticException.class);
          assertThat(Money.of(Long.MAX_VALUE).times(new BigDecimal("1e-1000000000")))
              .isEqualTo(Money.ZERO);
        });
  }

  @Test
  void shouldBeAWholeNumber_whenWrittenToAndReadFromJson() {
    assertThat(json.writeValueAsString(Money.of(1250))).isEqualTo("1250");
    assertThat(json.readValue("1250", Money.class)).isEqualTo(Money.of(1250));
  }

  @ParameterizedTest
  @ValueSource(strings = {"12.5", "0.1", "9223372036854775808"})
  void shouldRefuseJson_whenItIsNotAWholeNumberOfGrosze(String text) {
    assertThatThrownBy(() -> json.readValue(text, Money.class)).isInstanceOf(Exception.class);
  }
}
