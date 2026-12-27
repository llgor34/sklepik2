package pl.breakpoint.foundation.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpStatusCode;

class ProblemsTest {

  @ParameterizedTest
  @CsvSource({
    "400, BAD_REQUEST",
    "401, UNAUTHENTICATED",
    "403, FORBIDDEN",
    "429, TOO_MANY_ATTEMPTS",
    "404, NOT_FOUND",
    "409, CONFLICT",
    "405, METHOD_NOT_ALLOWED",
    "406, NOT_ACCEPTABLE",
    "413, PAYLOAD_TOO_LARGE",
    "415, UNSUPPORTED_MEDIA_TYPE",
    "500, INTERNAL_SERVER_ERROR",
    "503, SERVICE_UNAVAILABLE"
  })
  void shouldUseStableCode_whenStatusHasOne(int status, String code) {
    assertThat(codeOf(status)).isEqualTo(code);
  }

  // Spring has renamed the constants behind 413 and 422, so their names must not leak.
  @ParameterizedTest
  @CsvSource({"422", "599"})
  void shouldUseGenericCode_whenStatusHasNoStableCode(int status) {
    assertThat(codeOf(status)).isEqualTo("ERROR");
  }

  private static Object codeOf(int status) {
    return Problems.of(HttpStatusCode.valueOf(status), "/api/v1/hello").getProperties().get("code");
  }
}
