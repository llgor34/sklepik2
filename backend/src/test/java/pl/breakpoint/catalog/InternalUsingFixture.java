package pl.breakpoint.catalog;

import pl.breakpoint.foundation.standins.SampleCatalog;

/** Read by ModularityTest only: a module reaching into foundation, which is not allowed. */
record InternalUsingFixture(SampleCatalog catalog) {}
