-- Unfinished events of Spring Modulith; the columns are those of its JPA entity. A sale correction
-- with two snapshots of 100 lines is far over TEXT, hence MEDIUMTEXT.
CREATE TABLE event_publication (
  id UUID NOT NULL PRIMARY KEY,
  listener_id VARCHAR(512) NOT NULL,
  event_type VARCHAR(512) NOT NULL,
  serialized_event MEDIUMTEXT NOT NULL,
  publication_date DATETIME(6) NOT NULL,
  completion_date DATETIME(6) NULL,
  last_resubmission_date DATETIME(6) NULL,
  completion_attempts INT NOT NULL,
  status VARCHAR(20) NULL,
  INDEX ix_event_publication_completion_date (completion_date),
  INDEX ix_event_publication_status (status)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_polish_as_ci;

-- Events that can no longer be read, kept for a person to look at.
CREATE TABLE event_publication_unreadable LIKE event_publication;
