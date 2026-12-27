package pl.breakpoint.foundation.standins;

import java.util.List;
import java.util.Optional;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Fallback;
import org.springframework.context.annotation.Profile;
import pl.breakpoint.foundation.contracts.ArticleInfo;
import pl.breakpoint.foundation.contracts.ArticleLookup;
import pl.breakpoint.foundation.contracts.BreakLookup;
import pl.breakpoint.foundation.contracts.ChosenItem;
import pl.breakpoint.foundation.contracts.DiscountCheck;
import pl.breakpoint.foundation.contracts.DiscountLookup;
import pl.breakpoint.foundation.contracts.ItemNotFoundException;
import pl.breakpoint.foundation.contracts.PricedItem;
import pl.breakpoint.foundation.contracts.ProductInfo;
import pl.breakpoint.foundation.contracts.ProductLookup;
import pl.breakpoint.foundation.contracts.ShopBreak;

/** Everywhere outside dev and test: there is nothing. */
@Configuration(proxyBeanMethods = false)
@Profile(Profiles.NO_DATA)
class EmptyLookups {

  @Bean
  @Fallback
  ProductLookup noProducts() {
    return new NoProducts();
  }

  @Bean
  @Fallback
  ArticleLookup noArticles() {
    return new NoArticles();
  }

  @Bean
  @Fallback
  BreakLookup noBreaks() {
    return new NoBreaks();
  }

  @Bean
  @Fallback
  DiscountLookup noDiscounts() {
    return (code, time) -> new DiscountCheck.Invalid(DiscountCheck.Reason.UNKNOWN_CODE);
  }

  private static class NoProducts implements ProductLookup {
    @Override
    public Optional<ProductInfo> findById(long id) {
      return Optional.empty();
    }

    @Override
    public Optional<ProductInfo> findByCode(String code) {
      return Optional.empty();
    }

    @Override
    public List<ProductInfo> findByName(String text) {
      return List.of();
    }

    @Override
    public PricedItem price(ChosenItem chosen) {
      throw new ItemNotFoundException();
    }
  }

  private static class NoArticles implements ArticleLookup {
    @Override
    public Optional<ArticleInfo> findById(long id) {
      return Optional.empty();
    }

    @Override
    public Optional<ArticleInfo> findByCode(String code) {
      return Optional.empty();
    }

    @Override
    public List<ArticleInfo> findByName(String text) {
      return List.of();
    }

    @Override
    public PricedItem price(ChosenItem chosen) {
      throw new ItemNotFoundException();
    }
  }

  private static class NoBreaks implements BreakLookup {
    @Override
    public List<ShopBreak> today() {
      return List.of();
    }

    @Override
    public Optional<ShopBreak> at(java.time.Instant time) {
      return Optional.empty();
    }
  }
}
