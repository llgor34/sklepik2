package pl.breakpoint.foundation.contracts;

/** How many options of a group may be chosen, and whether one option may be taken twice. */
public record OptionRule(int min, int max, boolean repeatsAllowed) {

  public OptionRule {
    if (min < 0 || max < min) {
      throw new IllegalArgumentException("Needs 0 <= min <= max");
    }
  }
}
