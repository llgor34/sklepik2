package pl.breakpoint.foundation.devsale;

import org.springframework.http.HttpStatus;
import pl.breakpoint.foundation.ApiException;

/** A sale needs a line, and the lookups offer nothing to put on it. */
class NothingToSellException extends ApiException {

  NothingToSellException() {
    super(HttpStatus.CONFLICT, "NOTHING_TO_SELL", "Nie ma czego sprzedać.");
  }
}
