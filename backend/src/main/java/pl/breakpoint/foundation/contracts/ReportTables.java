package pl.breakpoint.foundation.contracts;

import java.util.List;

/**
 * Offered by every module that has entities to report. Analytics (C) takes all implementations as a
 * {@code List<ReportTables>}, so there is no stand-in.
 */
public interface ReportTables {

  List<ReportTable> tables();
}
