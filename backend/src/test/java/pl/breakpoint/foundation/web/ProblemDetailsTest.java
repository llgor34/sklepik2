package pl.breakpoint.foundation.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

// Without the security filters; their 401 and 403 are tested with the whole application.
@WebMvcTest(HelloController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(ProblemDetailsTest.FailingController.class)
@ExtendWith(OutputCaptureExtension.class)
class ProblemDetailsTest {

  private static final String PERSONAL_DATA = "jan.kowalski@example.test";
  private static final String SERVER_ERROR =
      "Wystąpił nieoczekiwany błąd. Spróbuj ponownie później.";

  @Autowired private MockMvc mvc;

  @MockitoBean private Clock clock;

  @Test
  void shouldReturnNotFoundProblem_whenPathIsNotMapped() throws Exception {
    ResultActions result = mvc.perform(get("/api/v1/missing"));

    result.andExpect(status().isNotFound());
    assertProblem(
        result,
        """
        {"type": "about:blank", "title": "Not Found", "status": 404, "detail": "%s",
         "instance": "/api/v1/missing", "code": "NOT_FOUND"}
        """
            .formatted("Nie znaleziono zasobu."));
  }

  @Test
  void shouldReturnMethodNotAllowedProblem_whenMethodIsNotSupported() throws Exception {
    ResultActions result = mvc.perform(post("/api/v1/hello"));

    result.andExpect(status().isMethodNotAllowed()).andExpect(header().string("Allow", "GET"));
    assertProblem(
        result,
        """
        {"type": "about:blank", "title": "Method Not Allowed", "status": 405, "detail": "%s",
         "instance": "/api/v1/hello", "code": "METHOD_NOT_ALLOWED"}
        """
            .formatted("Niedozwolona metoda żądania."));
  }

  @Test
  void shouldReturnServerErrorProblem_whenUnexpectedExceptionIsThrown() throws Exception {
    ResultActions result = mvc.perform(get("/test/unexpected"));

    result.andExpect(status().isInternalServerError());
    assertProblem(
        result,
        """
        {"type": "about:blank", "title": "Internal Server Error", "status": 500, "detail": "%s",
         "instance": "/test/unexpected", "code": "INTERNAL_SERVER_ERROR"}
        """
            .formatted(SERVER_ERROR));
  }

  @Test
  void shouldNotExposeExceptionMessage_whenUnexpectedExceptionIsThrown(CapturedOutput output)
      throws Exception {
    String body =
        mvc.perform(get("/test/unexpected")).andReturn().getResponse().getContentAsString();

    assertThat(body).doesNotContain(PERSONAL_DATA);
    assertThat(output).doesNotContain(PERSONAL_DATA);
  }

  @Test
  void shouldLogExceptionTypes_whenUnexpectedExceptionIsThrown(CapturedOutput output)
      throws Exception {
    mvc.perform(get("/test/unexpected"));

    assertThat(output)
        .contains("Unexpected error on GET /test/unexpected")
        .contains(IllegalStateException.class.getName())
        .contains(IllegalArgumentException.class.getName());
  }

  @Test
  void shouldNotExposeReason_whenFrameworkExceptionIsAServerError(CapturedOutput output)
      throws Exception {
    ResultActions result = mvc.perform(get("/test/unavailable"));

    result.andExpect(status().isServiceUnavailable());
    assertProblem(
        result,
        """
        {"type": "about:blank", "title": "Service Unavailable", "status": 503, "detail": "%s",
         "instance": "/test/unavailable", "code": "SERVICE_UNAVAILABLE"}
        """
            .formatted(SERVER_ERROR));
    assertThat(output).doesNotContain(PERSONAL_DATA);
  }

  @Test
  void shouldLogTheTypeOnly_whenALockFailureBecomesAConflict(CapturedOutput output)
      throws Exception {
    ResultActions result = mvc.perform(get("/test/deadlock"));

    result.andExpect(status().isConflict());
    assertThat(output)
        .contains("Lock failure on GET /test/deadlock")
        .contains(CannotAcquireLockException.class.getName())
        .doesNotContain(PERSONAL_DATA);
  }

  @Test
  void shouldNotLog_whenTheVersionCheckRefusesASave(CapturedOutput output) throws Exception {
    ResultActions result = mvc.perform(get("/test/stale"));

    result.andExpect(status().isConflict());
    assertThat(output).doesNotContain("/test/stale");
  }

  private static void assertProblem(ResultActions result, String expected) throws Exception {
    result
        .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(content().json(expected, JsonCompareMode.STRICT));
  }

  @RestController
  static class FailingController {

    @GetMapping("/test/unexpected")
    String unexpected() {
      throw new IllegalStateException(PERSONAL_DATA, new IllegalArgumentException(PERSONAL_DATA));
    }

    @GetMapping("/test/deadlock")
    String deadlock() {
      throw new CannotAcquireLockException(PERSONAL_DATA);
    }

    @GetMapping("/test/stale")
    String stale() {
      throw new OptimisticLockingFailureException(PERSONAL_DATA);
    }

    @GetMapping("/test/unavailable")
    String unavailable() {
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, PERSONAL_DATA);
    }
  }
}
