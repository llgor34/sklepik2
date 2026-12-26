package pl.breakpoint.foundation.web;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;

import java.time.Clock;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** CORS stays closed outside dev; each subclass picks one such profile. */
@WebMvcTest(HelloController.class)
abstract class AbstractClosedCorsTest {

  @Autowired private MockMvc mvc;

  @MockitoBean private Clock clock;

  @BeforeEach
  void fixTime() {
    when(clock.instant()).thenReturn(Instant.parse("2026-01-15T13:05:00Z"));
  }

  @Test
  void shouldNotAllowPreflight_whenProfileIsNotDev() throws Exception {
    mvc.perform(preflight("http://localhost:4200"))
        .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
  }

  @Test
  void shouldNotAllowRequest_whenProfileIsNotDev() throws Exception {
    mvc.perform(get("/api/v1/hello").header(HttpHeaders.ORIGIN, "http://localhost:4200"))
        .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
  }

  private static MockHttpServletRequestBuilder preflight(String origin) {
    return options("/api/v1/hello")
        .header(HttpHeaders.ORIGIN, origin)
        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET");
  }
}
