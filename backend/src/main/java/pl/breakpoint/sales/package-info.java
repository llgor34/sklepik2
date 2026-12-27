/** Sales and Customers (module B). */
@ApplicationModule(
    allowedDependencies = {
      "foundation",
      "foundation :: values",
      "foundation :: contracts",
      "foundation :: lists"
    })
package pl.breakpoint.sales;

import org.springframework.modulith.ApplicationModule;
