package pl.breakpoint.foundation.contracts;

import org.springframework.http.HttpStatus;
import pl.breakpoint.foundation.ApiException;

/** The chosen options do not fit the item. The API code is {@code OPTIONS_<problem>}. */
public class InvalidOptionsException extends ApiException {

  public enum Problem {
    UNKNOWN_OPTION("Wybrano nieznaną opcję."),
    TOO_FEW("Wybrano za mało opcji."),
    TOO_MANY("Wybrano za dużo opcji."),
    REPEAT_NOT_ALLOWED("Tej opcji nie można wybrać więcej niż raz.");

    private final String detail;

    Problem(String detail) {
      this.detail = detail;
    }
  }

  private final Problem problem;

  public InvalidOptionsException(Problem problem) {
    super(HttpStatus.BAD_REQUEST, "OPTIONS_" + problem.name(), problem.detail);
    this.problem = problem;
  }

  public Problem problem() {
    return problem;
  }
}
