package pl.breakpoint.catalog;

import pl.breakpoint.foundation.web.SafeStackTrace;

/** Read by ModularityTest only: a module reaching into foundation, which is not allowed. */
record InternalUsingFixture(SafeStackTrace internal) {}
