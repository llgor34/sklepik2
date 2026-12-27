package pl.breakpoint.foundation.contracts;

import org.springframework.http.HttpStatus;
import pl.breakpoint.foundation.ApiException;

/** There is no product or article with this id. */
public class ItemNotFoundException extends ApiException {

  public ItemNotFoundException() {
    super(HttpStatus.NOT_FOUND, "ITEM_NOT_FOUND", "Nie znaleziono pozycji.");
  }
}
