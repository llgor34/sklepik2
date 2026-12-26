package pl.breakpoint.foundation.web;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@ActiveProfiles("dev")
class DevCorsTest extends AbstractCorsTest {

  @Autowired private MockMvc mvc;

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

  @Test
  void shouldAllowCredentials_whenTheFrontendRefreshes() throws Exception {
    mvc.perform(
            options("/api/v1/auth/refresh")
                .header(HttpHeaders.ORIGIN, "http://localhost:4200")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
        .andExpect(status().isOk())
        .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));
  }

  @Test
  void shouldLetTheFrontendReadTheAnswer_whenItIsNotLoggedIn() throws Exception {
    mvc.perform(get("/api/v1/hello").header(HttpHeaders.ORIGIN, "http://localhost:4200"))
        .andExpect(status().isUnauthorized())
        .andExpect(
            header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:4200"));
  }

  private static MockHttpServletRequestBuilder preflight(String origin) {
    return options("/api/v1/hello")
        .header(HttpHeaders.ORIGIN, origin)
        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET");
  }
}
