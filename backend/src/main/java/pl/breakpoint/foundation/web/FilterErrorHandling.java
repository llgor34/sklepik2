package pl.breakpoint.foundation.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

/**
 * Answers what a filter throws, for example a database failure while the security filters load the
 * account, like an error of a controller. Without this the servlet container would log the
 * messages.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
class FilterErrorHandling extends OncePerRequestFilter {

  private final HandlerExceptionResolver errors;

  FilterErrorHandling(@Qualifier("handlerExceptionResolver") HandlerExceptionResolver errors) {
    this.errors = errors;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    try {
      chain.doFilter(request, response);
    } catch (RuntimeException | ServletException e) {
      if (response.isCommitted()) {
        // Too late for another answer; the type says enough.
        throw new ServletException(e.getClass().getName());
      }
      errors.resolveException(request, response, null, e);
    }
  }
}
