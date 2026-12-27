package pl.breakpoint.catalog;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;
import pl.breakpoint.foundation.values.TaxRate;
import pl.breakpoint.foundation.values.Unit;

/**
 * A product as the form sends it. {@code version} is the one the client read; only a change needs
 * it. What depends on several fields is checked by {@link ProductChecks}.
 */
record ProductRequest(
    @NotBlank(message = "Pole jest wymagane.") @Size(max = 100, message = "Najwyżej 100 znaków.")
        String name,
    @NotBlank(message = "Pole jest wymagane.") @Size(max = 64, message = "Najwyżej 64 znaki.")
        String code,
    @NotNull(message = "Pole jest wymagane.") Long categoryId,
    @NotNull(message = "Pole jest wymagane.") Unit unit,
    Money price,
    @NotNull(message = "Pole jest wymagane.") Money cost,
    @NotNull(message = "Pole jest wymagane.") TaxRate taxRate,
    @NotNull(message = "Pole jest wymagane.") Quantity stock,
    Quantity lowStockLimit,
    Long version) {

  ProductRequest {
    name = name == null ? null : name.strip();
    code = code == null ? null : code.strip();
  }
}
