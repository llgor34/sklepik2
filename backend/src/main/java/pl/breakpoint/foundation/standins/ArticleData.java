package pl.breakpoint.foundation.standins;

import java.util.List;
import java.util.Map;
import pl.breakpoint.foundation.contracts.ArticleInfo;
import pl.breakpoint.foundation.contracts.ProductPortion;
import pl.breakpoint.foundation.values.TaxRate;

/** {@code ingredients} are the sample products behind the ids of the recipe and the options. */
record ArticleData(
    ArticleInfo info,
    TaxRate taxRate,
    List<ProductPortion> recipe,
    Map<Long, ProductData> ingredients) {}
