package pl.breakpoint.foundation.web;

import java.time.Clock;
import java.time.format.DateTimeFormatter;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pl.breakpoint.foundation.AnyLoggedInUser;
import pl.breakpoint.foundation.ShopTime;

@RestController
@RequestMapping("/api/v1/hello")
class HelloController {

  private static final DateTimeFormatter SERVER_TIME =
      DateTimeFormatter.ofPattern("uuuu-MM-dd'T'HH:mm:ssxxx");

  private final Clock clock;

  HelloController(Clock clock) {
    this.clock = clock;
  }

  @AnyLoggedInUser
  @GetMapping
  HelloResponse hello() {
    String serverTime = SERVER_TIME.format(clock.instant().atZone(ShopTime.ZONE));
    return new HelloResponse("Witaj w BreakPoint", serverTime);
  }
}
