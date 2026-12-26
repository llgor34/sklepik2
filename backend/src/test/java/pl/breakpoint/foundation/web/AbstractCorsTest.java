package pl.breakpoint.foundation.web;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.mariadb.MariaDBContainer;
import pl.breakpoint.MariaDbContainer;
import pl.breakpoint.TestSecrets;

/** The whole application, so that CORS is checked through the security filters. */
@SpringBootTest
@AutoConfigureMockMvc
abstract class AbstractCorsTest {

  @ServiceConnection static final MariaDBContainer DATABASE = MariaDbContainer.create();

  static {
    DATABASE.start();
  }

  @DynamicPropertySource
  static void secrets(DynamicPropertyRegistry registry) {
    TestSecrets.register(registry);
  }
}
