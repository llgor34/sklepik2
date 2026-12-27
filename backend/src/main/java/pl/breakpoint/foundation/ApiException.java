package pl.breakpoint.foundation;

import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;

/** A domain error that reaches the client as Problem Details with its own code and Polish text. */
public abstract class ApiException extends RuntimeException {

  private final HttpStatus status;
  private final String code;
  private final transient HttpHeaders headers;

  protected ApiException(HttpStatus status, String code, String detail) {
    this(status, code, detail, new HttpHeaders());
  }

  protected ApiException(HttpStatus status, String code, String detail, HttpHeaders headers) {
    super(detail);
    this.status = status;
    this.code = code;
    this.headers = headers;
  }

  public HttpStatus status() {
    return status;
  }

  public String code() {
    return code;
  }

  public HttpHeaders headers() {
    return headers;
  }

  /** The wrong fields, if the error is about some; else empty. */
  public List<InvalidField> fields() {
    return List.of();
  }
}
