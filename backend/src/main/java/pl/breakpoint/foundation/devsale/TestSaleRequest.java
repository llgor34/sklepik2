package pl.breakpoint.foundation.devsale;

import jakarta.validation.constraints.NotNull;

record TestSaleRequest(@NotNull Type type) {

  enum Type {
    COMPLETED,
    CORRECTED
  }
}
