package pl.breakpoint.catalog;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

record CategoryRequest(
    @NotBlank(message = "Pole jest wymagane.") @Size(max = 100, message = "Najwyżej 100 znaków.")
        String name) {

  CategoryRequest {
    name = name == null ? null : name.strip();
  }
}
