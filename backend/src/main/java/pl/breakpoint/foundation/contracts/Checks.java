package pl.breakpoint.foundation.contracts;

/** Argument checks shared by the records of this package. */
final class Checks {

  private Checks() {}

  static void positive(long value, String name) {
    if (value <= 0) {
      throw new IllegalArgumentException(name + " must be positive");
    }
  }
}
