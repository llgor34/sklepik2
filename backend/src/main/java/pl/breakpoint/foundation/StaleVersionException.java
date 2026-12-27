package pl.breakpoint.foundation;

import org.springframework.http.HttpStatus;

/** The client changes a version that is not the current one any more: 409 {@code CONFLICT}. */
public class StaleVersionException extends ApiException {

  public static final String DETAIL =
      "Ktoś inny zmienił te dane w międzyczasie. Wczytaj aktualną wersję i wprowadź zmiany"
          + " ponownie.";

  public StaleVersionException() {
    super(HttpStatus.CONFLICT, "CONFLICT", DETAIL);
  }
}
