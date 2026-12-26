package pl.breakpoint.foundation.web;

import org.springframework.http.HttpStatus;
import pl.breakpoint.foundation.ApiException;

class PayloadTooLarge extends ApiException {

  PayloadTooLarge() {
    super(HttpStatus.CONTENT_TOO_LARGE, "PAYLOAD_TOO_LARGE", "Żądanie jest zbyt duże.");
  }
}
