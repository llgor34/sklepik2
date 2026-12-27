package pl.breakpoint.foundation.contracts;

import java.util.List;
import java.util.Objects;

/**
 * A module's entities as a table of texts ready for print. {@code key} is unique among all tables;
 * every row has one cell per column, an empty text where there is nothing.
 */
public record ReportTable(String key, String title, List<String> columns, List<List<String>> rows) {

  public ReportTable {
    Objects.requireNonNull(key, "key");
    Objects.requireNonNull(title, "title");
    columns = List.copyOf(columns);
    rows = rows.stream().map(List::copyOf).toList();
    int width = columns.size();
    if (rows.stream().anyMatch(row -> row.size() != width)) {
      throw new IllegalArgumentException("Every row needs one cell per column");
    }
  }
}
