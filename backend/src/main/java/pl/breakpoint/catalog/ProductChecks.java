package pl.breakpoint.catalog;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import pl.breakpoint.foundation.InvalidField;
import pl.breakpoint.foundation.InvalidFieldsException;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.Unit;

/** The rules of a product that go beyond one field being present. */
final class ProductChecks {

  private static final long MAX_GROSZE = 999_999_999;
  private static final BigDecimal MAX_QUANTITY = new BigDecimal("999999999.999");

  private ProductChecks() {}

  static void check(ProductRequest request) {
    List<InvalidField> wrong = new ArrayList<>();
    boolean pieces = request.unit() == Unit.PCS;
    if (pieces && request.price() == null) {
      wrong.add(new InvalidField("price", "Podaj cenę."));
    } else if (!pieces && request.price() != null) {
      wrong.add(new InvalidField("price", "Produkt w g lub ml nie ma ceny sprzedaży."));
    }
    checkMoney(wrong, "price", request.price());
    checkMoney(wrong, "cost", request.cost());
    checkQuantity(wrong, "stock", request.stock(), MAX_QUANTITY.negate());
    checkQuantity(wrong, "lowStockLimit", request.lowStockLimit(), BigDecimal.ZERO);
    if (!wrong.isEmpty()) {
      throw new InvalidFieldsException(wrong);
    }
  }

  private static void checkMoney(List<InvalidField> wrong, String field, Money amount) {
    if (amount != null && (amount.isNegative() || amount.grosze() > MAX_GROSZE)) {
      wrong.add(new InvalidField(field, "Kwota od 0 do 9 999 999,99 zł."));
    }
  }

  private static void checkQuantity(
      List<InvalidField> wrong, String field, Quantity quantity, BigDecimal min) {
    if (quantity == null) {
      return;
    }
    if (quantity.value().compareTo(min) < 0 || quantity.value().compareTo(MAX_QUANTITY) > 0) {
      String range = min.signum() < 0 ? "od -999 999 999,999" : "od 0";
      wrong.add(new InvalidField(field, "Ilość " + range + " do 999 999 999,999."));
    }
  }
}
