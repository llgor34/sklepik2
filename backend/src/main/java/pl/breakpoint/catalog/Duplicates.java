package pl.breakpoint.catalog;

import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import pl.breakpoint.foundation.InvalidFieldsException;

/** For two people adding the same value at the same moment: only the database can notice. */
final class Duplicates {

  private Duplicates() {}

  /**
   * Runs a save that writes at once.
   *
   * @throws InvalidFieldsException with {@code taken} when it breaks the unique constraint
   */
  static void refuse(String constraint, InvalidFieldsException taken, Runnable save) {
    try {
      save.run();
    } catch (DataIntegrityViolationException broken) {
      if (broken.getCause() instanceof ConstraintViolationException violation
          && violation.getConstraintName() != null
          && violation.getConstraintName().endsWith(constraint)) {
        throw taken;
      }
      throw broken;
    }
  }
}
