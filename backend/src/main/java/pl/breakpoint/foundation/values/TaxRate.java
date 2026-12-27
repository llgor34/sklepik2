package pl.breakpoint.foundation.values;

import java.util.OptionalInt;

/** VAT rate of an item. Exempt is not the same as 0 %. */
public enum TaxRate {
  VAT_23(OptionalInt.of(23)),
  VAT_8(OptionalInt.of(8)),
  VAT_5(OptionalInt.of(5)),
  VAT_0(OptionalInt.of(0)),
  EXEMPT(OptionalInt.empty());

  private final OptionalInt percent;

  TaxRate(OptionalInt percent) {
    this.percent = percent;
  }

  public OptionalInt percent() {
    return percent;
  }
}
