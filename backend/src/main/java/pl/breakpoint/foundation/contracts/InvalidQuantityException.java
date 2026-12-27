package pl.breakpoint.foundation.contracts;

import org.springframework.http.HttpStatus;
import pl.breakpoint.foundation.ApiException;

/** Things are sold in whole pieces, at least one. */
public class InvalidQuantityException extends ApiException {

  public InvalidQuantityException() {
    super(HttpStatus.BAD_REQUEST, "INVALID_QUANTITY", "Ilość musi być liczbą całkowitą od 1.");
  }
}
