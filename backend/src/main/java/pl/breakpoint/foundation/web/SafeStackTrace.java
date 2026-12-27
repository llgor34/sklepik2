package pl.breakpoint.foundation.web;

/** Stack trace without exception messages, which may contain personal data. */
public final class SafeStackTrace {

  private static final int MAX_CAUSES = 10;

  private SafeStackTrace() {}

  public static String of(Throwable error) {
    StringBuilder trace = new StringBuilder();
    Throwable cause = error;
    for (int depth = 0; cause != null && depth < MAX_CAUSES; depth++) {
      trace.append('\n').append(cause.getClass().getName());
      for (StackTraceElement frame : cause.getStackTrace()) {
        trace.append("\n\tat ").append(frame);
      }
      cause = cause.getCause();
    }
    return trace.toString();
  }
}
