package pl.breakpoint.foundation.events;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.ClassUtils;
import tools.jackson.databind.json.JsonMapper;

/**
 * The stored events in plain SQL: Modulith's own queries load whole entities, and one row that
 * cannot be read makes them fail for all rows.
 */
@Component
class StoredEvents {

  private static final Logger LOG = LoggerFactory.getLogger(StoredEvents.class);

  private static final String UNFINISHED =
      " WHERE completion_date IS NULL"
          + " AND (status IS NULL OR status IN ('PUBLISHED', 'PROCESSING', 'RESUBMITTED'))";
  private static final String FAIL_UNFINISHED =
      "UPDATE event_publication SET status = 'FAILED'" + UNFINISHED;
  private static final String SELECT_UNFINISHED = "SELECT id FROM event_publication" + UNFINISHED;
  private static final String OLDER = " AND COALESCE(last_resubmission_date, publication_date) < ?";

  private final JdbcTemplate jdbc;
  private final TransactionTemplate transaction;
  // The mapper Modulith writes and reads the events with: the application's only one.
  private final JsonMapper json;

  StoredEvents(JdbcTemplate jdbc, TransactionTemplate transaction, JsonMapper json) {
    this.jdbc = jdbc;
    this.transaction = transaction;
    this.json = json;
  }

  /** For the start of the application, when nothing can be running yet. */
  void failUnfinished() {
    jdbc.update(FAIL_UNFINISHED);
  }

  /**
   * Only for when no receiver is running or waiting. Looks first, without locks: an update that
   * searches would lock rows a sale is just storing, and one of the two would be rolled back.
   */
  void failUnfinishedOlderThan(Instant limit) {
    LocalDateTime before = LocalDateTime.ofInstant(limit, ZoneOffset.UTC);
    jdbc.queryForList(SELECT_UNFINISHED + OLDER, String.class, before)
        .forEach(id -> jdbc.update(FAIL_UNFINISHED + OLDER + " AND id = ?", before, id));
  }

  /** Moves failed events that cannot be read out of the way; nothing is deleted. */
  void setAsideUnreadable() {
    List<Row> failed =
        jdbc.query(
            "SELECT id, event_type, serialized_event FROM event_publication"
                + " WHERE completion_date IS NULL AND status = 'FAILED'",
            (row, number) -> new Row(row.getString(1), row.getString(2), row.getString(3)));
    failed.forEach(this::check);
  }

  private void check(Row row) {
    String current;
    try {
      Class<?> type = ClassUtils.forName(row.type(), getClass().getClassLoader());
      current = json.writeValueAsString(json.readerFor(type).readValue(row.payload()));
    } catch (ClassNotFoundException | LinkageError | RuntimeException ex) {
      setAside(row.id(), ex);
      return;
    }
    // Modulith finds a finished event by its text, which changes when the event gains a field.
    if (!current.equals(row.payload())) {
      jdbc.update(
          "UPDATE event_publication SET serialized_event = ? WHERE id = ?", current, row.id());
    }
  }

  private void setAside(String id, Throwable cause) {
    transaction.executeWithoutResult(status -> {
      jdbc.update(
          "INSERT INTO event_publication_unreadable"
              + " SELECT * FROM event_publication WHERE id = ?",
          id);
      jdbc.update("DELETE FROM event_publication WHERE id = ?", id);
    });
    // Only the type: the message quotes what is stored.
    LOG.error(
        "Stored event {} cannot be read ({}) and was moved to event_publication_unreadable",
        id,
        cause.getClass().getName());
  }

  private record Row(String id, String type, String payload) {}
}
