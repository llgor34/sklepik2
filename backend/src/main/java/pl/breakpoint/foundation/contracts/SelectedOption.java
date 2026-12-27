package pl.breakpoint.foundation.contracts;

import java.util.Objects;

/** A chosen option of one piece, with its name as it was when priced. */
public record SelectedOption(long optionId, String name, int count) {

  public SelectedOption {
    Checks.positive(optionId, "optionId");
    Objects.requireNonNull(name, "name");
    Checks.positive(count, "count");
  }
}
