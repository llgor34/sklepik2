package pl.breakpoint.foundation.standins;

import java.util.List;
import pl.breakpoint.foundation.contracts.ArticleInfo;
import pl.breakpoint.foundation.contracts.ProductPortion;
import pl.breakpoint.foundation.values.TaxRate;

public record ArticleData(ArticleInfo info, TaxRate taxRate, List<ProductPortion> recipe) {}
