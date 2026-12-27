package pl.breakpoint.foundation.contracts;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.PaymentMethod;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.TaxRate;
import pl.breakpoint.foundation.values.Unit;
import tools.jackson.databind.json.JsonMapper;

class ContractRulesTest {

  // Sauce: 0 to 2, repeats allowed. Bread: exactly one, no repeats.
  private static final ArticleInfo ARTICLE =
      new ArticleInfo(
          new ItemDetails(ItemKind.ARTICLE, 1, "Hot dog", "Przekąski"),
          "1",
          Money.of(700),
          List.of(
              new OptionGroup(1, "Sos", new OptionRule(0, 2, true), List.of(option(1), option(2))),
              new OptionGroup(
                  2, "Bułka", new OptionRule(1, 2, false), List.of(option(3), option(4)))));

  @Test
  void shouldReturnOneEntryPerUse_whenAnAllowedOptionIsRepeated() {
    var chosen = ARTICLE.choose(List.of(new ChosenOption(3, 1), new ChosenOption(1, 2)));

    assertThat(chosen).extracting(ArticleOption::id).containsExactly(1L, 1L, 3L);
  }

  @ParameterizedTest
  @CsvSource({
    "'3:1,9:1', UNKNOWN_OPTION",
    "'1:1', TOO_FEW",
    "'3:1,1:3', TOO_MANY",
    "'3:1,1:1,2:1,1:1', TOO_MANY",
    "'3:1,1:2000000000', TOO_MANY",
    "'3:2', REPEAT_NOT_ALLOWED",
    "'3:1,3:1', REPEAT_NOT_ALLOWED"
  })
  void shouldNameTheProblem_whenOptionsDoNotFit(String choice, String problem) {
    var chosen =
        List.of(choice.split(",")).stream()
            .map(part -> part.split(":"))
            .map(p -> new ChosenOption(Long.parseLong(p[0]), Integer.parseInt(p[1])))
            .toList();

    assertThatThrownBy(() -> ARTICLE.choose(chosen))
        .isInstanceOfSatisfying(
            InvalidOptionsException.class,
            error -> {
              assertThat(error.problem().name()).isEqualTo(problem);
              assertThat(error.code()).isEqualTo("OPTIONS_" + problem);
              assertThat(error.status()).isEqualTo(HttpStatus.BAD_REQUEST);
            });
  }

  @Test
  void shouldRefuseIt_whenACountOrQuantityIsZero() {
    assertThatThrownBy(() -> new ChosenOption(1, 0)).isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new ChosenItem(1, 0, List.of()))
        .isInstanceOf(InvalidQuantityException.class);
    assertThatThrownBy(() -> new ProductPortion(1, Quantity.ZERO))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new OptionRule(2, 1, false))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void shouldIncludeStartAndExcludeEnd_whenABreakIsAsked() {
    ShopBreak third = new ShopBreak(3, "3", LocalTime.of(10, 35), LocalTime.of(10, 50));

    assertThat(third.contains(LocalTime.of(10, 35))).isTrue();
    assertThat(third.contains(LocalTime.of(10, 50))).isFalse();
  }

  @Test
  void shouldRefuseIt_whenAReportRowHasTheWrongWidth() {
    assertThatThrownBy(
            () -> new ReportTable("k", "t", List.of("a", "b"), List.of(List.of("only one"))))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void shouldRefuseIt_whenACorrectionIsNotALaterRevisionOfTheSameSale() {
    SaleSnapshot first = snapshot(1, 1);

    assertThatThrownBy(() -> new SaleCorrected(first, snapshot(2, 2)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new SaleCorrected(first, snapshot(1, 1)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(new SaleCorrected(first, snapshot(1, 2)).after().sale().revision()).isEqualTo(2);
  }

  @Test
  void shouldRefuseIt_whenACorrectionSkipsARevisionOrChangesTheTime() {
    SaleSnapshot first = snapshot(1, 1);
    SaleSnapshot later =
        snapshot(new SaleRef(1, 2, Instant.EPOCH.plusSeconds(1)), Money.ZERO, List.of(line(0)));

    assertThatThrownBy(() -> new SaleCorrected(first, snapshot(1, 3)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new SaleCorrected(first, later))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void shouldAcceptTheSale_whenTheTotalIsWhatWasPaidForTheLines() {
    SaleRef ref = new SaleRef(1, 1, Instant.EPOCH);

    assertThat(snapshot(ref, Money.of(500), List.of(line(200), line(300), line(0))).lines())
        .hasSize(3);
    assertThatThrownBy(() -> snapshot(ref, Money.of(499), List.of(line(200), line(300))))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> line(-1)).isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void shouldRefuseIt_whenASaleHasNoLine() {
    SaleRef ref = new SaleRef(1, 1, Instant.EPOCH);

    assertThatThrownBy(() -> snapshot(ref, Money.ZERO, List.of()))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @ParameterizedTest
  @CsvSource({"PCS, false", "G, true", "ML, true"})
  void shouldRefuseIt_whenThePriceDoesNotMatchTheUnit(Unit unit, boolean priced) {
    Optional<Money> price = priced ? Optional.of(Money.of(100)) : Optional.empty();

    assertThatThrownBy(() -> new ProductInfo(ARTICLE.item(), "1", price, unit))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @ParameterizedTest
  @ValueSource(strings = {"1.5", "0.999", "0", "-1", "1e100"})
  void shouldNameTheProblem_whenAQuantityIsNotWholePieces(String quantity) {
    assertThatThrownBy(() -> ChosenItem.of(1, new BigDecimal(quantity), List.of()))
        .isInstanceOfSatisfying(
            InvalidQuantityException.class,
            error -> assertThat(error.code()).isEqualTo("INVALID_QUANTITY"));
  }

  @Test
  void shouldNotCutOffTheFraction_whenAChosenItemIsReadFromJson() {
    JsonMapper json = JsonMapper.shared();

    assertThat(json.readValue("{\"itemId\":1,\"quantity\":2.0,\"options\":[]}", ChosenItem.class))
        .isEqualTo(new ChosenItem(1, 2, List.of()));
    assertThatThrownBy(() ->
            json.readValue("{\"itemId\":1,\"quantity\":1.5,\"options\":[]}", ChosenItem.class))
        .isInstanceOf(Exception.class);
  }

  @Test
  void shouldShowOnlyIdAndRevision_whenAnEventIsPrinted() {
    assertThat(new SaleCompleted(snapshot(7, 1)).toString())
        .isEqualTo("SaleCompleted[sale=SaleSnapshot[saleId=7, revision=1]]");
  }

  private static SaleSnapshot snapshot(long id, int revision) {
    return snapshot(new SaleRef(id, revision, Instant.EPOCH), Money.ZERO, List.of(line(0)));
  }

  private static SaleSnapshot snapshot(SaleRef ref, Money total, List<SaleLine> lines) {
    return new SaleSnapshot(
        ref,
        new SaleParties(1, null),
        new SalePayment(PaymentMethod.CARD, total, null),
        new SaleBreaks(null, null),
        lines);
  }

  private static SaleLine line(long paid) {
    return new SaleLine(
        ARTICLE.item(),
        1,
        List.of(),
        new LineMoney(Money.of(700), Money.of(paid), TaxRate.VAT_8, Money.ZERO),
        List.of());
  }

  private static ArticleOption option(long id) {
    return new ArticleOption(id, "o" + id, Money.ZERO, new ProductPortion(1, Quantity.of("1")));
  }
}
