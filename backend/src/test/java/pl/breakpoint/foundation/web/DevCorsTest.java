package pl.breakpoint.foundation.web;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@WebMvcTest(HelloController.class)
@ActiveProfiles("dev")
class DevCorsTest {

  @Autowired private MockMvc mvc;

  @MockitoBean private Clock clock;

  @BeforeEach
  void fixTime() {
    when(clock.instant()).thenReturn(Instant.parse("2026-01-15T13:05:00Z"));
  }

  @Test
  void shouldAllowPreflight_whenOriginIsTheFrontendDevServer() throws Exception {
    mvc.perform(preflight("http://localhost:4200"))
        .andExpect(status().isOk())
        .andExpect(
            header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:4200"));
  }

  @Test
  void shouldRefusePreflight_whenOriginIsAnother() throws Exception {
    mvc.perform(preflight("http://localhost:4300"))
        .andExpect(status().isForbidden())
        .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
  }

  @Test
  void shouldRefuseRequest_whenOriginIsAnother() throws Exception {
    mvc.perform(get("/api/v1/hello").header(HttpHeaders.ORIGIN, "http://evil.example.test"))
        .andExpect(status().isForbidden())
        .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
  }

  private static MockHttpServletRequestBuilder preflight(String origin) {
    return options("/api/v1/hello")
        .header(HttpHeaders.ORIGIN, origin)
        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET");
  }
}
