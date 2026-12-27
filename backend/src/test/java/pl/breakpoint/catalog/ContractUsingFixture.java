package pl.breakpoint.catalog;

import pl.breakpoint.foundation.contracts.ArticleLookup;
import pl.breakpoint.foundation.contracts.Settings;
import pl.breakpoint.foundation.values.Money;

/** Read by ModularityTest only: a module using what foundation offers. */
record ContractUsingFixture(ArticleLookup articles, Settings settings, Money price) {}
