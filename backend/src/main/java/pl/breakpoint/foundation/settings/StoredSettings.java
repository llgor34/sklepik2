package pl.breakpoint.foundation.settings;

import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.breakpoint.foundation.contracts.Settings;
import pl.breakpoint.foundation.values.Quantity;

@Service
class StoredSettings implements Settings {

  static final String LOW_STOCK_LIMIT = "low-stock-limit";
  static final Quantity DEFAULT_LOW_STOCK_LIMIT = Quantity.of(10);

  private final SettingRepository settings;

  StoredSettings(SettingRepository settings) {
    this.settings = settings;
  }

  @Override
  @Transactional(readOnly = true)
  public Quantity lowStockLimit() {
    return settings
        .findByName(LOW_STOCK_LIMIT)
        .map(setting -> Quantity.of(setting.value()))
        .orElse(DEFAULT_LOW_STOCK_LIMIT);
  }

  @Override
  @Transactional
  public void changeLowStockLimit(Quantity limit) {
    Objects.requireNonNull(limit, "limit");
    if (limit.compareTo(Quantity.ZERO) < 0) {
      throw new IllegalArgumentException("The low-stock limit cannot be negative");
    }
    store(LOW_STOCK_LIMIT, limit.value().toPlainString());
  }

  private void store(String name, String value) {
    settings
        .findByName(name)
        .ifPresentOrElse(
            setting -> setting.change(value), () -> settings.save(new Setting(name, value)));
  }
}
