package pl.breakpoint.foundation.auth;

import static pl.breakpoint.foundation.Permission.CUSTOMER_MANAGE;
import static pl.breakpoint.foundation.Permission.ORDER_STATUS_CHANGE;
import static pl.breakpoint.foundation.Permission.ORDER_VIEW;
import static pl.breakpoint.foundation.Permission.SALE_CREATE;

import java.util.Collections;
import java.util.EnumSet;
import java.util.Set;
import pl.breakpoint.foundation.Permission;

enum Role {
  ADMIN(EnumSet.allOf(Permission.class)),
  MANAGER(EnumSet.allOf(Permission.class)),
  CASHIER(EnumSet.of(SALE_CREATE, CUSTOMER_MANAGE, ORDER_VIEW, ORDER_STATUS_CHANGE)),
  KITCHEN(EnumSet.of(ORDER_VIEW, ORDER_STATUS_CHANGE));

  private final Set<Permission> permissions;

  Role(Set<Permission> permissions) {
    this.permissions = Collections.unmodifiableSet(permissions);
  }

  Set<Permission> permissions() {
    return permissions;
  }
}
