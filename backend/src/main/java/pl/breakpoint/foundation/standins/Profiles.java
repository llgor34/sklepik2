package pl.breakpoint.foundation.standins;

/** Samples exist only where they cannot be taken for real data. */
final class Profiles {

  static final String SAMPLE_DATA = "(dev | test) & !prod";
  static final String NO_DATA = "!((dev | test) & !prod)";

  private Profiles() {}
}
