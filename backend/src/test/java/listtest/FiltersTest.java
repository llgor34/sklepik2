package listtest;

import static org.assertj.core.api.Assertions.assertThat;
import static pl.breakpoint.foundation.lists.Filters.containing;
import static pl.breakpoint.foundation.lists.Filters.is;

import java.util.List;
import org.hibernate.SessionFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.domain.Specification;
import org.testcontainers.mariadb.MariaDBContainer;
import pl.breakpoint.MariaDbContainer;

/** Filters on an association must not lose the rows that have none. */
class FiltersTest {

  private static final MariaDBContainer DATABASE = MariaDbContainer.create();
  private static SessionFactory sessions;

  @BeforeAll
  static void openTheDatabase() {
    DATABASE.start();
    sessions =
        new Configuration()
            .addAnnotatedClass(Customer.class)
            .addAnnotatedClass(Sale.class)
            .setProperty("hibernate.connection.url", DATABASE.getJdbcUrl())
            .setProperty("hibernate.connection.username", DATABASE.getUsername())
            .setProperty("hibernate.connection.password", DATABASE.getPassword())
            .setProperty("hibernate.hbm2ddl.auto", "create")
            .buildSessionFactory();
    sessions.inTransaction(session -> {
      Customer anna = new Customer();
      anna.id = 1;
      anna.name = "Anna";
      session.persist(anna);
      session.persist(sale(1, "for Anna", anna));
      session.persist(sale(2, "Anna paid cash", null));
    });
  }

  @AfterAll
  static void close() {
    sessions.close();
    DATABASE.stop();
  }

  @Test
  void shouldKeepARowWithoutTheAssociation_whenAnotherFieldMatches() {
    assertThat(ids(containing("Anna", "note", "customer.name"))).containsExactly(1L, 2L);
  }

  @Test
  void shouldStillFilterByTheAssociation() {
    assertThat(ids(is("customer.name", "Anna"))).containsExactly(1L);
    assertThat(ids(Specification.<Sale>allOf(is("customer.id", 1L), is("customer.name", "Anna"))))
        .containsExactly(1L);
  }

  private static Sale sale(long id, String note, Customer customer) {
    Sale sale = new Sale();
    sale.id = id;
    sale.note = note;
    sale.customer = customer;
    return sale;
  }

  private static List<Long> ids(Specification<Sale> filter) {
    return sessions.fromSession(session -> {
      var builder = session.getCriteriaBuilder();
      var query = builder.createQuery(Sale.class);
      var root = query.from(Sale.class);
      query.where(filter.toPredicate(root, query, builder));
      query.orderBy(builder.asc(root.get("id")));
      return session.createQuery(query).getResultStream().map(sale -> sale.id).toList();
    });
  }
}
