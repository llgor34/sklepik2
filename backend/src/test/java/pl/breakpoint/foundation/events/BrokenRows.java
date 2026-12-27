package pl.breakpoint.foundation.events;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.modulith.events.core.EventSerializer;
import pl.breakpoint.foundation.contracts.SaleCompleted;

/** Stored events as they look after the code that wrote them has changed. */
final class BrokenRows {

  static final String GONE_CLASS = "pl.breakpoint.RemovedEvent";
  static final String GONE_CONSTANT = "CHEQUE";

  private static final String LISTENER =
      Receivers.Fragile.class.getName() + ".on(" + SaleCompleted.class.getName() + ")";

  private BrokenRows() {}

  /** Returns the ids of a row of an unknown class and of one with an unknown enum constant. */
  static String[] insert(JdbcTemplate jdbc, EventSerializer serializer) {
    String payload = (String) serializer.serialize(new SaleCompleted(SampleEvents.sale(90, 1, 1)));
    return new String[] {
      row(jdbc, GONE_CLASS, payload),
      row(jdbc, SaleCompleted.class.getName(), payload.replace("BLIK", GONE_CONSTANT))
    };
  }

  /** Rows whose receiver stopped without recording anything. */
  static void insertLost(JdbcTemplate jdbc, EventSerializer serializer, int count) {
    for (int i = 0; i < count; i++) {
      SaleCompleted event = new SaleCompleted(SampleEvents.sale(100 + i, 1, 1));
      String id = row(jdbc, SaleCompleted.class.getName(), (String) serializer.serialize(event));
      jdbc.update("UPDATE event_publication SET status = 'PROCESSING' WHERE id = ?", id);
    }
  }

  private static String row(JdbcTemplate jdbc, String type, String payload) {
    String id = UUID.randomUUID().toString();
    jdbc.update(
        "INSERT INTO event_publication (id, listener_id, event_type, serialized_event,"
            + " publication_date, completion_attempts, status)"
            + " VALUES (?, ?, ?, ?, '2020-01-01 00:00:00', 1, 'FAILED')",
        id,
        LISTENER,
        type,
        payload);
    return id;
  }
}
