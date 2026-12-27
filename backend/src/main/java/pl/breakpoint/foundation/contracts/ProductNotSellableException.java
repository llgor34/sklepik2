package pl.breakpoint.foundation.contracts;

import org.springframework.http.HttpStatus;
import pl.breakpoint.foundation.ApiException;

/** The product is an ingredient only and cannot be sold by itself. */
public class ProductNotSellableException extends ApiException {

  public ProductNotSellableException() {
    super(
        HttpStatus.BAD_REQUEST, "PRODUCT_NOT_SELLABLE", "Tego produktu nie sprzedaje się osobno.");
  }
}
