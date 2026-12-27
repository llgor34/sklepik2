package pl.breakpoint.foundation.standins;

import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import org.springframework.context.annotation.Fallback;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import pl.breakpoint.foundation.contracts.ArticleInfo;
import pl.breakpoint.foundation.contracts.ArticleLookup;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.ItemNotFoundException;
import pl.breakpoint.foundation.contracts.PricedItem;
import pl.breakpoint.foundation.contracts.ProductLookup;

@Component
@Fallback
@Profile(Profiles.SAMPLE_DATA)
class SampleArticleLookup implements ArticleLookup {

  private final ProductLookup products;

  SampleArticleLookup(ProductLookup products) {
    this.products = products;
  }

  @Override
  public Optional<ArticleInfo> findById(long id) {
    return data(id).map(ArticleData::info);
  }

  @Override
  public Optional<ArticleInfo> findByCode(String code) {
    return articles().filter(a -> a.code().equals(code)).findFirst();
  }

  @Override
  public List<ArticleInfo> findByName(String text) {
    return articles().filter(a -> SamplePricing.nameContains(a.item().name(), text)).toList();
  }

  @Override
  public PricedItem price(ChosenItem chosen) {
    ArticleData article = data(chosen.itemId()).orElseThrow(ItemNotFoundException::new);
    return SamplePricing.article(article, chosen);
  }

  private Optional<ArticleData> data(long id) {
    return SampleCatalog.articles(products).stream()
        .filter(a -> a.info().item().id() == id)
        .findFirst();
  }

  private Stream<ArticleInfo> articles() {
    return SampleCatalog.articles(products).stream().map(ArticleData::info);
  }
}
