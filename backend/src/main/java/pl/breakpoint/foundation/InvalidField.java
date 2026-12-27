package pl.breakpoint.foundation;

/** One entry of {@code errors} in a 400: which field or parameter is wrong and why, in Polish. */
public record InvalidField(String field, String message) {}
