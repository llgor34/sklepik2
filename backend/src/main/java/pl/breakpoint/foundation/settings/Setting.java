package pl.breakpoint.foundation.settings;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import pl.breakpoint.foundation.BaseEntity;

@Entity
@Table(name = "setting")
class Setting extends BaseEntity {

  private String name;

  @Column(name = "setting_value")
  private String value;

  protected Setting() {}

  Setting(String name, String value) {
    this.name = name;
    this.value = value;
  }

  String value() {
    return value;
  }

  void change(String newValue) {
    value = newValue;
  }
}
