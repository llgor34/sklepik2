package pl.breakpoint.foundation.contracts;

/** An option the customer picked, and how many times. */
public record ChosenOption(long optionId, int count) {

  public ChosenOption {
    Checks.positive(optionId, "optionId");
    Checks.positive(count, "count");
  }
}
