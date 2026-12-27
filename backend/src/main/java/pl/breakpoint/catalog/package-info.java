/** Catalog and Stock (module A). */
@ApplicationModule(
    allowedDependencies = {
      "foundation",
      "foundation :: values",
      "foundation :: contracts",
      "foundation :: lists"
    })
package pl.breakpoint.catalog;

import org.springframework.modulith.ApplicationModule;
