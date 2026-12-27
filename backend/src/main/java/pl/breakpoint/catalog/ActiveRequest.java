package pl.breakpoint.catalog;

import jakarta.validation.constraints.NotNull;

record ActiveRequest(@NotNull(message = "Pole jest wymagane.") Boolean active) {}
