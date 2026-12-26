package pl.breakpoint.foundation.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.DefaultCorsProcessor;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

/**
 * Refuses large request bodies before anything reads them, also without a login: parsing them would
 * fill the memory. Applies to every path, so that no way of writing a path gets around it.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 20)
class BodyLimitFilter extends OncePerRequestFilter {

  static final long MAX_BYTES = 64L * 1024;

  private final HandlerExceptionResolver errors;
  private final ObjectProvider<CorsConfigurationSource> cors;

  BodyLimitFilter(
      @Qualifier("handlerExceptionResolver") HandlerExceptionResolver errors,
      @Qualifier("corsConfigurationSource") ObjectProvider<CorsConfigurationSource> cors) {
    this.errors = errors;
    this.cors = cors;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    long length = request.getContentLengthLong();
    if (length > MAX_BYTES) {
      refuse(request, response, new PayloadTooLarge());
      return;
    }
    try {
      // A known length is enforced by the server; only an unknown one has to be counted.
      chain.doFilter(length < 0 ? new LimitedRequest(request, MAX_BYTES) : request, response);
    } catch (PayloadTooLarge e) {
      refuse(request, response, e);
    }
  }

  // This filter runs before the security filters, which would otherwise add the CORS headers.
  private void refuse(
      HttpServletRequest request, HttpServletResponse response, PayloadTooLarge error)
      throws IOException {
    CorsConfigurationSource source = cors.getIfAvailable();
    if (source != null
        && !new DefaultCorsProcessor()
            .processRequest(source.getCorsConfiguration(request), request, response)) {
      return;
    }
    errors.resolveException(request, response, null, error);
  }
}
