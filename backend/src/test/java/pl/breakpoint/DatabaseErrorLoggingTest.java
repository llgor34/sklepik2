package pl.breakpoint;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.persistence.EntityManager;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.persistence.autoconfigure.EntityScan;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.modulith.events.jpa.updating.DefaultJpaEventPublication;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mariadb.MariaDBContainer;
import testfixtures.duplicate.UniqueRow;

// Only this context creates the fixture table; the application itself keeps ddl-auto=validate.
@SpringBootTest(properties = "spring.jpa.hibernate.ddl-auto=create")
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers
// Closed with its database still up; a cached context would wait for it when the JVM ends.
@DirtiesContext
@ExtendWith(OutputCaptureExtension.class)
@Import(DatabaseErrorLoggingTest.DuplicateController.class)
class DatabaseErrorLoggingTest {

  private static final String PERSONAL_DATA = "duplicate.person@example.test";

  @Container @ServiceConnection static final MariaDBContainer DATABASE = MariaDbContainer.create();

  @Autowired private MockMvc mvc;

  @DynamicPropertySource
  static void secrets(DynamicPropertyRegistry registry) {
    TestSecrets.register(registry);
  }

  @Test
  void shouldLogErrorTypeWithoutValue_whenUniqueColumnGetsADuplicate(CapturedOutput output)
      throws Exception {
    mvc.perform(post("/test/duplicate").with(user("test"))).andExpect(status().isOk());

    mvc.perform(post("/test/duplicate").with(user("test")))
        .andExpect(status().isInternalServerError());

    assertThat(output)
        .contains("Unexpected error on POST /test/duplicate")
        .contains(ConstraintViolationException.class.getName())
        .doesNotContain(PERSONAL_DATA);
  }

  @TestConfiguration(proxyBeanMethods = false)
  // Replaces the automatic scan, so Modulith's stored events are named too.
  @EntityScan(
      basePackageClasses = {
        UniqueRow.class,
        BreakPointApplication.class,
        DefaultJpaEventPublication.class
      })
  @RestController
  static class DuplicateController {

    private final EntityManager entityManager;
    private final TransactionTemplate transaction;

    DuplicateController(EntityManager entityManager, TransactionTemplate transaction) {
      this.entityManager = entityManager;
      this.transaction = transaction;
    }

    @PostMapping("/test/duplicate")
    void save() {
      transaction.executeWithoutResult(
          status -> entityManager.persist(new UniqueRow(PERSONAL_DATA)));
    }
  }
}
