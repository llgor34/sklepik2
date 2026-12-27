package pl.breakpoint.foundation.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.http.HttpMethod;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import pl.breakpoint.foundation.AnyLoggedInUser;
import pl.breakpoint.foundation.Permission;
import pl.breakpoint.foundation.PublicEndpoint;
import pl.breakpoint.foundation.RequiresPermission;

class EndpointMarkTest extends AuthIntegrationTest {

  @Autowired
  @Qualifier("requestMappingHandlerMapping")
  private RequestMappingHandlerMapping mappings;

  @Test
  void shouldHaveExactlyOneGuardedMark_whenAnEndpointBelongsToTheApplication() {
    List<Endpoint> endpoints =
        endpoints()
            .map(e -> new Endpoint(e.getValue().getBeanType(), e.getValue().getMethod()))
            .toList();

    assertThat(endpoints).hasSizeGreaterThanOrEqualTo(5);
    assertThat(wronglyMarked(endpoints)).isEmpty();
  }

  @Test
  void shouldReportTheEndpoint_whenItHasNoMarkOrTheProxyWouldSkipIt() {
    assertThat(wronglyMarked(endpointsOf(Fixture.class)))
        .extracting(endpoint -> endpoint.method().getName())
        .containsExactlyInAnyOrder("unmarked", "privateOne", "finalOne", "staticOne");
  }

  @Test
  void shouldReportTheEndpoint_whenTheControllerIsFinal() {
    assertThat(wronglyMarked(endpointsOf(FinalFixture.class)))
        .extracting(endpoint -> endpoint.method().getName())
        .containsExactly("inFinalClass");
  }

  @Test
  void shouldNeedALoginExactlyWhenNotMarkedPublic() throws Exception {
    for (var endpoint : endpoints().toList()) {
      boolean open = isMarked(endpoint.getValue().getMethod(), PublicEndpoint.class);
      // A path variable such as {id} needs some value.
      String path =
          endpoint.getKey().getPatternValues().iterator().next().replaceAll("\\{[^}]+}", "1");
      String method = endpoint.getKey().getMethodsCondition().getMethods().iterator().next().name();

      var response =
          mvc.perform(request(HttpMethod.valueOf(method), path)).andReturn().getResponse();

      if (open) {
        assertThat(response.getContentAsString()).as(path).doesNotContain("UNAUTHENTICATED");
      } else {
        assertThat(response.getContentAsString()).as(path).contains("UNAUTHENTICATED");
      }
    }
  }

  private Stream<java.util.Map.Entry<RequestMappingInfo, HandlerMethod>> endpoints() {
    return mappings.getHandlerMethods().entrySet().stream()
        .filter(e -> isApplicationCode(e.getValue().getBeanType()));
  }

  // Controllers that tests add are nested in a test class.
  private static boolean isApplicationCode(Class<?> type) {
    return type.getPackageName().startsWith("pl.breakpoint")
        && (type.getEnclosingClass() == null
            || !type.getEnclosingClass().getName().endsWith("Test"));
  }

  private static List<Endpoint> endpointsOf(Class<?> controller) {
    return Arrays.stream(controller.getDeclaredMethods())
        .map(method -> new Endpoint(controller, method))
        .toList();
  }

  private static List<Endpoint> wronglyMarked(List<Endpoint> endpoints) {
    return endpoints.stream()
        .filter(endpoint -> marks(endpoint.method()) != 1 || escapesTheProxy(endpoint))
        .toList();
  }

  private static long marks(Method method) {
    return Stream.of(RequiresPermission.class, AnyLoggedInUser.class, PublicEndpoint.class)
        .filter(mark -> isMarked(method, mark))
        .count();
  }

  // The permission check is done by a subclass, which cannot override these.
  private static boolean escapesTheProxy(Endpoint endpoint) {
    int method = endpoint.method().getModifiers();
    return Modifier.isPrivate(method)
        || Modifier.isFinal(method)
        || Modifier.isStatic(method)
        || Modifier.isFinal(endpoint.controller().getModifiers());
  }

  private static boolean isMarked(
      Method method, Class<? extends java.lang.annotation.Annotation> mark) {
    return AnnotatedElementUtils.hasAnnotation(method, mark)
        || AnnotatedElementUtils.hasAnnotation(method.getDeclaringClass(), mark);
  }

  static class Fixture {

    @GetMapping("/fixture/unmarked")
    void unmarked() {}

    @AnyLoggedInUser
    @GetMapping("/fixture/any")
    void anyUser() {}

    @PublicEndpoint
    @GetMapping("/fixture/open")
    void open() {}

    @RequiresPermission(Permission.ORDER_VIEW)
    @GetMapping("/fixture/guarded")
    void guarded() {}

    @AnyLoggedInUser
    @GetMapping("/fixture/private")
    private void privateOne() {}

    @AnyLoggedInUser
    @GetMapping("/fixture/final")
    final void finalOne() {}

    @AnyLoggedInUser
    @GetMapping("/fixture/static")
    static void staticOne() {}
  }

  static final class FinalFixture {

    @AnyLoggedInUser
    @GetMapping("/fixture/in-final-class")
    void inFinalClass() {}
  }

  private record Endpoint(Class<?> controller, Method method) {}
}
