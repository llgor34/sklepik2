package pl.breakpoint.foundation.standins;

import java.util.List;
import java.util.Optional;
import org.springframework.context.annotation.Fallback;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import pl.breakpoint.foundation.contracts.ArticleInfo;
import pl.breakpoint.foundation.contracts.ArticleLookup;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.ItemNotFoundException;
import pl.breakpoint.foundation.contracts.PricedItem;

@Component
@Fallback
@Profile(Profiles.SAMPLE_DATA)
class SampleArticleLookup implements ArticleLookup {

  private static final List<ArticleData> ARTICLES =
      List.of(SampleCatalog.HOT_DOG, SampleCatalog.ZAPIEKANKA);

  @Override
  public Optional<ArticleInfo> findByCode(String code) {
    return ARTICLES.stream().map(ArticleData::info).filter(a -> a.code().equals(code)).findFirst();
  }

  @Override
  public List<ArticleInfo> findByName(String text) {
    return ARTICLES.stream()
        .map(ArticleData::info)
        .filter(a -> SamplePricing.nameContains(a.item().name(), text))
        .toList();
  }

  @Override
  public PricedItem price(ChosenItem chosen) {
    ArticleData article =
        ARTICLES.stream()
            .filter(a -> a.info().item().id() == chosen.itemId())
            .findFirst()
            .orElseThrow(ItemNotFoundException::new);
    return SamplePricing.article(article, chosen);
  }
}
