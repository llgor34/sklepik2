package pl.breakpoint.foundation.web;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** CORS stays closed outside dev; each subclass picks one such profile. */
abstract class AbstractClosedCorsTest extends AbstractCorsTest {

  @Autowired private MockMvc mvc;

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
