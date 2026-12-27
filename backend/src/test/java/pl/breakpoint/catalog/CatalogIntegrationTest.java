package pl.breakpoint.catalog;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.concurrent.CompletableFuture;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.mariadb.MariaDBContainer;
import pl.breakpoint.MariaDbContainer;
import pl.breakpoint.TestSecrets;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** The application with a real database, an empty catalog and a user who may manage it. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
abstract class CatalogIntegrationTest {

  static final String PRODUCTS = "/api/v1/products";
  static final String CATEGORIES = "/api/v1/categories";

  @ServiceConnection static final MariaDBContainer DATABASE = MariaDbContainer.create();

  static {
    DATABASE.start();
  }

  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate jdbc;
  @Autowired DataSource dataSource;

  @DynamicPropertySource
  static void secrets(DynamicPropertyRegistry registry) {
    TestSecrets.register(registry);
  }

  @BeforeEach
  void emptyCatalog() {
    jdbc.update("DELETE FROM catalog_product");
    jdbc.update("DELETE FROM catalog_category");
  }

  MvcResult send(MockHttpServletRequestBuilder request) throws Exception {
    var manager = user("manager").authorities(new SimpleGrantedAuthority("CATALOG_MANAGE"));
    return mvc.perform(request.with(manager)).andReturn();
  }

  MvcResult read(String url) throws Exception {
    return send(get(url));
  }

  MvcResult create(String url, ObjectNode body) throws Exception {
    return send(post(url).contentType(MediaType.APPLICATION_JSON).content(body.toString()));
  }

  MvcResult replace(String url, ObjectNode body) throws Exception {
    return send(put(url).contentType(MediaType.APPLICATION_JSON).content(body.toString()));
  }

  long category(String name) throws Exception {
    return json(create(CATEGORIES, object().put("name", name))).get("id").asLong();
  }

  /** A valid product in pieces; tests change what they are about. */
  static ObjectNode product(String name, String code, long category) {
    return object()
        .put("name", name)
        .put("code", code)
        .put("categoryId", category)
        .put("unit", "PCS")
        .put("price", 250)
        .put("cost", 120)
        .put("taxRate", "VAT_8")
        .put("stock", 10);
  }

  JsonNode added(ObjectNode product) throws Exception {
    MvcResult result = create(PRODUCTS, product);
    if (result.getResponse().getStatus() != 201) {
      throw new AssertionError("Not added: " + result.getResponse().getContentAsString());
    }
    return json(result);
  }

  static ObjectNode object() {
    return JsonMapper.shared().createObjectNode();
  }

  static int status(MvcResult result) {
    return result.getResponse().getStatus();
  }

  static JsonNode json(MvcResult result) throws Exception {
    return JsonMapper.shared().readTree(result.getResponse().getContentAsString());
  }

  /**
   * Runs the request while another transaction holds the row it has to write, and commits that
   * transaction only then: what two saves at the same moment do, without depending on luck.
   */
  MvcResult whileUncommitted(String otherChange, Request request) throws Exception {
    try (Connection other = dataSource.getConnection();
        Statement statement = other.createStatement()) {
      other.setAutoCommit(false);
      statement.executeUpdate(otherChange);
      var running = CompletableFuture.supplyAsync(() -> run(request));
      // Long enough for the request to read and to wait for the lock.
      Thread.sleep(1500);
      boolean waited = !running.isDone();
      other.commit();
      other.setAutoCommit(true);
      if (!waited) {
        throw new AssertionError("The request did not wait for the other transaction");
      }
      return running.get();
    } catch (SQLException failed) {
      throw new AssertionError(failed);
    }
  }

  private static MvcResult run(Request request) {
    try {
      return request.perform();
    } catch (Exception failed) {
      throw new AssertionError(failed);
    }
  }

  interface Request {
    MvcResult perform() throws Exception;
  }
}
