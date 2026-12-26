package pl.breakpoint.foundation.web;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;

// Without the security filters; who may call is tested with the whole application.
@WebMvcTest(HelloController.class)
@AutoConfigureMockMvc(addFilters = false)
class HelloControllerTest {

  @Autowired private MockMvc mvc;

  @MockitoBean private Clock clock;

  @Test
  void shouldReturnWinterOffset_whenWarsawIsOnStandardTime() throws Exception {
    assertHelloBody("2026-01-15T13:05:00Z", "2026-01-15T14:05:00+01:00");
  }

  @Test
  void shouldReturnSummerOffset_whenWarsawIsOnDaylightTime() throws Exception {
    assertHelloBody("2026-07-15T12:05:00Z", "2026-07-15T14:05:00+02:00");
  }

  private void assertHelloBody(String now, String serverTime) throws Exception {
    when(clock.instant()).thenReturn(Instant.parse(now));
    String expected =
        """
        {"message": "Witaj w BreakPoint", "serverTime": "%s"}
        """
            .formatted(serverTime);

    mvc.perform(get("/api/v1/hello"))
        .andExpect(status().isOk())
        .andExpect(content().contentType(MediaType.APPLICATION_JSON))
        .andExpect(content().json(expected, JsonCompareMode.STRICT));
  }
}
