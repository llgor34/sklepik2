package pl.breakpoint.foundation.auth;

import static org.springframework.security.config.Customizer.withDefaults;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.annotation.AnnotationTemplateExpressionDefaults;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.web.servlet.HandlerExceptionResolver;

/** Deny by default: everything except the paths below needs a logged-in user. */
@Configuration(proxyBeanMethods = false)
@EnableWebSecurity
@EnableMethodSecurity
class SecurityConfig {

  private static final String[] PUBLIC_POSTS = {
    AuthController.PATH + "/login",
    AuthController.PATH + "/refresh",
    AuthController.PATH + "/logout"
  };

  private final HandlerExceptionResolver errors;

  // Errors found by the filters are answered by the same handler as those of controllers.
  SecurityConfig(@Qualifier("handlerExceptionResolver") HandlerExceptionResolver errors) {
    this.errors = errors;
  }

  // Spring Security would publish resource metadata there to anybody and has no switch for it.
  @Bean
  @Order(1)
  SecurityFilterChain wellKnownFilterChain(HttpSecurity http) {
    http.securityMatcher("/.well-known/**")
        .csrf(AbstractHttpConfigurer::disable)
        .requestCache(AbstractHttpConfigurer::disable)
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(requests -> requests.anyRequest().denyAll())
        .exceptionHandling(e ->
            e.authenticationEntryPoint((request, response, error) ->
                errors.resolveException(request, response, null, error)));
    return http.build();
  }

  @Bean
  @Order(2)
  SecurityFilterChain securityFilterChain(
      HttpSecurity http, JwtDecoder decoder, SignedInUsers users) {
    AuthenticationEntryPoint unauthenticated =
        (request, response, error) -> errors.resolveException(request, response, null, error);
    AccessDeniedHandler forbidden =
        (request, response, error) -> errors.resolveException(request, response, null, error);
    // No CSRF token: API calls carry a bearer header, which another site cannot set, and the
    // only cookie is SameSite=Strict and limited to /api/v1/auth.
    http.csrf(AbstractHttpConfigurer::disable)
        .cors(withDefaults())
        .logout(AbstractHttpConfigurer::disable)
        .requestCache(AbstractHttpConfigurer::disable)
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(requests ->
            requests
                .dispatcherTypeMatchers(DispatcherType.ERROR)
                .permitAll()
                .requestMatchers(HttpMethod.POST, PUBLIC_POSTS)
                .permitAll()
                .requestMatchers(HttpMethod.GET, "/actuator/health")
                .permitAll()
                .anyRequest()
                .authenticated())
        .oauth2ResourceServer(server ->
            server
                .jwt(j -> j.decoder(decoder).jwtAuthenticationConverter(users::authenticate))
                .bearerTokenResolver(tokenResolver())
                .authenticationEntryPoint(unauthenticated)
                .accessDeniedHandler(forbidden))
        .exceptionHandling(
            e -> e.authenticationEntryPoint(unauthenticated).accessDeniedHandler(forbidden));
    return http.build();
  }

  // An old token sent along to login, refresh or logout must not get the request refused.
  private static BearerTokenResolver tokenResolver() {
    DefaultBearerTokenResolver header = new DefaultBearerTokenResolver();
    Set<String> open = Set.of(PUBLIC_POSTS);
    return (HttpServletRequest request) ->
        open.contains(request.getRequestURI().substring(request.getContextPath().length()))
            ? null
            : header.resolve(request);
  }

  @Bean
  PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  static AnnotationTemplateExpressionDefaults permissionTemplates() {
    return new AnnotationTemplateExpressionDefaults();
  }
}
