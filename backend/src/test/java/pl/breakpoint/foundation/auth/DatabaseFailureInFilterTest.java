package pl.breakpoint.foundation.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.json.JsonCompareMode;

@ExtendWith(OutputCaptureExtension.class)
class DatabaseFailureInFilterTest extends AuthIntegrationTest {

  private static final String PERSONAL_DATA = "jan.kowalski@example.test";

  @MockitoBean private LoginSessionRepository sessions;
  @Autowired private AccessTokens tokens;

  @Test
  void shouldReturnServerErrorProblem_whenTheAccountCannotBeLoaded(CapturedOutput output)
      throws Exception {
    when(sessions.findSignedIn(anyLong(), anyLong()))
        .thenThrow(new DataAccessResourceFailureException(PERSONAL_DATA));

    mvc.perform(me(tokens.issue(1, 1)))
        .andExpect(status().isInternalServerError())
        .andExpect(
            content()
                .json(
                    """
                    {"type": "about:blank", "title": "Internal Server Error", "status": 500,
                     "detail": "Wystąpił nieoczekiwany błąd. Spróbuj ponownie później.",
                     "instance": "/api/v1/auth/me", "code": "INTERNAL_SERVER_ERROR"}
                    """,
                    JsonCompareMode.STRICT));

    assertThat(output)
        .contains("Unexpected error on GET", DataAccessResourceFailureException.class.getName())
        .doesNotContain(PERSONAL_DATA);
  }
}
