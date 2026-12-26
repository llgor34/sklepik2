package pl.breakpoint;

import org.testcontainers.mariadb.MariaDBContainer;
import org.testcontainers.utility.MountableFile;

/** MariaDB as in db/compose.yaml: the same version and the project's own server config. */
public final class MariaDbContainer {

  private static final int READABLE_NOT_WRITABLE = 0644;

  private MariaDbContainer() {}

  public static MariaDBContainer create() {
    return new MariaDBContainer("mariadb:12.3")
        .withCopyFileToContainer(
            MountableFile.forHostPath("../db/conf.d/breakpoint.cnf", READABLE_NOT_WRITABLE),
            "/etc/mysql/conf.d/breakpoint.cnf");
  }
}
