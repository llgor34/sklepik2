package pl.breakpoint.foundation.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import pl.breakpoint.foundation.Permission;
import pl.breakpoint.foundation.RequiresPermission;

@Import(PermissionTest.GuardedController.class)
class PermissionTest extends AuthIntegrationTest {

  private static final Set<String> STAFF_OF_THE_OFFICE = Set.of("ADMIN", "MANAGER");
  private static final Set<String> AT_THE_TILL = Set.of("ADMIN", "MANAGER", "CASHIER");
  private static final Set<String> EVERYBODY = Set.of("ADMIN", "MANAGER", "CASHIER", "KITCHEN");

  // The table of the approved plan, written out again on purpose.
  private static final Map<Permission, Set<String>> TABLE = table();

  private static Map<Permission, Set<String>> table() {
    Map<Permission, Set<String>> table = new HashMap<>();
    table.put(Permission.STAFF_MANAGE, STAFF_OF_THE_OFFICE);
    table.put(Permission.CATALOG_MANAGE, STAFF_OF_THE_OFFICE);
    table.put(Permission.STOCK_MANAGE, STAFF_OF_THE_OFFICE);
    table.put(Permission.STATISTICS_VIEW, STAFF_OF_THE_OFFICE);
    table.put(Permission.REPORT_VIEW, STAFF_OF_THE_OFFICE);
    table.put(Permission.REPORT_REGENERATE, STAFF_OF_THE_OFFICE);
    table.put(Permission.SALE_CREATE, AT_THE_TILL);
    table.put(Permission.CUSTOMER_MANAGE, AT_THE_TILL);
    table.put(Permission.ORDER_VIEW, EVERYBODY);
    table.put(Permission.ORDER_STATUS_CHANGE, EVERYBODY);
    table.put(Permission.SALE_CORRECT, STAFF_OF_THE_OFFICE);
    table.put(Permission.SERVICE_MANAGE, STAFF_OF_THE_OFFICE);
    table.put(Permission.DISCOUNT_MANAGE, STAFF_OF_THE_OFFICE);
    table.put(Permission.BREAK_MANAGE, STAFF_OF_THE_OFFICE);
    table.put(Permission.SETTINGS_MANAGE, STAFF_OF_THE_OFFICE);
    return table;
  }

  @ParameterizedTest
  @EnumSource(Role.class)
  void shouldAllowExactlyThePermissionsOfTheTable_whenRoleCallsEachEndpoint(Role role)
      throws Exception {
    String token = signIn(account(role)).accessToken();

    for (Permission permission : Permission.values()) {
      var response =
          mvc.perform(
                  get("/test/permission/" + permission)
                      .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
              .andReturn()
              .getResponse();
      int expected = TABLE.get(permission).contains(role.name()) ? 200 : 403;

      assertThat(response.getStatus()).as(permission.name()).isEqualTo(expected);
      if (expected == 403) {
        assertThat(response.getContentType()).isEqualTo("application/problem+json");
        assertThat(response.getContentAsString())
            .contains("\"code\":\"FORBIDDEN\"", "Brak uprawnień do tej operacji.");
      }
    }
  }

  @RestController
  static class GuardedController {

    @RequiresPermission(Permission.STAFF_MANAGE)
    @GetMapping("/test/permission/STAFF_MANAGE")
    void staff() {}

    @RequiresPermission(Permission.CATALOG_MANAGE)
    @GetMapping("/test/permission/CATALOG_MANAGE")
    void catalog() {}

    @RequiresPermission(Permission.STOCK_MANAGE)
    @GetMapping("/test/permission/STOCK_MANAGE")
    void stock() {}

    @RequiresPermission(Permission.STATISTICS_VIEW)
    @GetMapping("/test/permission/STATISTICS_VIEW")
    void statistics() {}

    @RequiresPermission(Permission.REPORT_VIEW)
    @GetMapping("/test/permission/REPORT_VIEW")
    void report() {}

    @RequiresPermission(Permission.REPORT_REGENERATE)
    @GetMapping("/test/permission/REPORT_REGENERATE")
    void regenerate() {}

    @RequiresPermission(Permission.SALE_CREATE)
    @GetMapping("/test/permission/SALE_CREATE")
    void sale() {}

    @RequiresPermission(Permission.CUSTOMER_MANAGE)
    @GetMapping("/test/permission/CUSTOMER_MANAGE")
    void customer() {}

    @RequiresPermission(Permission.ORDER_VIEW)
    @GetMapping("/test/permission/ORDER_VIEW")
    void orders() {}

    @RequiresPermission(Permission.ORDER_STATUS_CHANGE)
    @GetMapping("/test/permission/ORDER_STATUS_CHANGE")
    void orderStatus() {}

    @RequiresPermission(Permission.SALE_CORRECT)
    @GetMapping("/test/permission/SALE_CORRECT")
    void saleCorrect() {}

    @RequiresPermission(Permission.SERVICE_MANAGE)
    @GetMapping("/test/permission/SERVICE_MANAGE")
    void services() {}

    @RequiresPermission(Permission.DISCOUNT_MANAGE)
    @GetMapping("/test/permission/DISCOUNT_MANAGE")
    void discounts() {}

    @RequiresPermission(Permission.BREAK_MANAGE)
    @GetMapping("/test/permission/BREAK_MANAGE")
    void breaks() {}

    @RequiresPermission(Permission.SETTINGS_MANAGE)
    @GetMapping("/test/permission/SETTINGS_MANAGE")
    void settings() {}
  }
}
