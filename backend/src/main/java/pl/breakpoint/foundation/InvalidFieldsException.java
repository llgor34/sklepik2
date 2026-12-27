package pl.breakpoint.foundation;

import java.util.List;
import org.springframework.http.HttpStatus;

/**
 * Fields that only the domain can refuse, such as a code that is taken. Answered like a failed
 * validation: 400 {@code BAD_REQUEST} with {@code errors}.
 */
public class InvalidFieldsException extends ApiException {

  private final transient List<InvalidField> fields;

  public InvalidFieldsException(List<InvalidField> fields) {
    super(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Popraw zaznaczone pola.");
    this.fields = List.copyOf(fields);
  }

  public InvalidFieldsException(String field, String message) {
    this(List.of(new InvalidField(field, message)));
  }

  @Override
  public List<InvalidField> fields() {
    return fields;
  }
}
