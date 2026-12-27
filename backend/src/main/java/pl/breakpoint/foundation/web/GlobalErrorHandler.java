package pl.breakpoint.foundation.web;

import jakarta.servlet.http.HttpServletRequest;
import java.sql.SQLException;
import java.util.Objects;
import org.apache.tomcat.util.http.InvalidParameterException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import pl.breakpoint.foundation.ApiException;
import pl.breakpoint.foundation.InvalidField;

@RestControllerAdvice
class GlobalErrorHandler extends ResponseEntityExceptionHandler {

  private static final int RECORD_CHANGED = 1020;
  private static final Logger LOG = LoggerFactory.getLogger(GlobalErrorHandler.class);

  @Override
  protected ResponseEntity<Object> handleExceptionInternal(
      Exception ex, Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    HttpServletRequest servletRequest = ((ServletWebRequest) request).getRequest();
    if (status.is5xxServerError()) {
      log(ex, servletRequest);
    }
    HttpHeaders problemHeaders = new HttpHeaders();
    problemHeaders.putAll(headers);
    problemHeaders.setContentType(MediaType.APPLICATION_PROBLEM_JSON);
    ProblemDetail problem = Problems.of(status, servletRequest.getRequestURI());
    return super.handleExceptionInternal(ex, problem, problemHeaders, status, request);
  }

  // The JSON reader wraps what the request body throws while it is read.
  @Override
  protected ResponseEntity<Object> handleHttpMessageNotReadable(
      HttpMessageNotReadableException ex,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    for (Throwable cause = ex.getCause(); cause != null; cause = cause.getCause()) {
      if (cause instanceof PayloadTooLarge tooLarge) {
        HttpServletRequest servletRequest = ((ServletWebRequest) request).getRequest();
        return ResponseEntity.status(tooLarge.status())
            .contentType(MediaType.APPLICATION_PROBLEM_JSON)
            .body(Problems.of(tooLarge, servletRequest.getRequestURI()));
      }
    }
    return super.handleHttpMessageNotReadable(ex, headers, status, request);
  }

  @Override
  protected ResponseEntity<Object> handleMethodArgumentNotValid(
      MethodArgumentNotValidException ex,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    String path = ((ServletWebRequest) request).getRequest().getRequestURI();
    ProblemDetail problem = Problems.of(status, path);
    // Never the rejected value: it may be a password.
    problem.setProperty(
        "errors",
        ex.getBindingResult().getFieldErrors().stream()
            .map(error -> new InvalidField(error.getField(), error.getDefaultMessage()))
            .toList());
    return ResponseEntity.status(status)
        .contentType(MediaType.APPLICATION_PROBLEM_JSON)
        .body(problem);
  }

  @ExceptionHandler(ApiException.class)
  ResponseEntity<ProblemDetail> handleDomain(ApiException ex, HttpServletRequest request) {
    return ResponseEntity.status(ex.status())
        .headers(ex.headers())
        .contentType(MediaType.APPLICATION_PROBLEM_JSON)
        .body(Problems.of(ex, request.getRequestURI()));
  }

  // Two saves at the same moment: the version check of the database refuses the later one.
  // A refused version is expected. A lock that was not given, or a deadlock, is worth a look.
  @ExceptionHandler(ConcurrencyFailureException.class)
  ResponseEntity<ProblemDetail> handleConcurrencyFailure(
      ConcurrencyFailureException ex, HttpServletRequest request) {
    if (!(ex instanceof OptimisticLockingFailureException)) {
      LOG.warn(
          "Lock failure on {} {}{}", request.getMethod(), route(request), SafeStackTrace.of(ex));
    }
    return conflict(request);
  }

  private static ResponseEntity<ProblemDetail> conflict(HttpServletRequest request) {
    HttpStatus status = HttpStatus.CONFLICT;
    return ResponseEntity.status(status)
        .contentType(MediaType.APPLICATION_PROBLEM_JSON)
        .body(Problems.of(status, request.getRequestURI()));
  }

  // MariaDB refuses to write a row that another transaction changed after this one read it, and
  // Spring knows no better name for that than a general database error.
  private static boolean isLostRace(Throwable error) {
    for (Throwable cause = error; cause != null; cause = cause.getCause()) {
      if (cause instanceof SQLException sql && sql.getErrorCode() == RECORD_CHANGED) {
        return true;
      }
    }
    return false;
  }

  // Tomcat refusing form parameters: too large (the same limit as BodyLimitFilter) or malformed.
  @ExceptionHandler(InvalidParameterException.class)
  ResponseEntity<ProblemDetail> handleParameters(
      InvalidParameterException ex, HttpServletRequest request) {
    HttpStatusCode status = HttpStatusCode.valueOf(ex.getErrorCode());
    return ResponseEntity.status(status)
        .contentType(MediaType.APPLICATION_PROBLEM_JSON)
        .body(Problems.of(status, request.getRequestURI()));
  }

  @ExceptionHandler(AuthenticationException.class)
  ResponseEntity<ProblemDetail> handleUnauthenticated(HttpServletRequest request) {
    HttpStatus status = HttpStatus.UNAUTHORIZED;
    return ResponseEntity.status(status)
        .header(HttpHeaders.WWW_AUTHENTICATE, "Bearer")
        .contentType(MediaType.APPLICATION_PROBLEM_JSON)
        .body(Problems.of(status, request.getRequestURI()));
  }

  @ExceptionHandler(AccessDeniedException.class)
  ResponseEntity<ProblemDetail> handleForbidden(HttpServletRequest request) {
    HttpStatus status = HttpStatus.FORBIDDEN;
    return ResponseEntity.status(status)
        .contentType(MediaType.APPLICATION_PROBLEM_JSON)
        .body(Problems.of(status, request.getRequestURI()));
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<ProblemDetail> handleUnexpected(Exception ex, HttpServletRequest request) {
    if (isLostRace(ex)) {
      return conflict(request);
    }
    log(ex, request);
    HttpStatus status = HttpStatus.INTERNAL_SERVER_ERROR;
    return ResponseEntity.status(status)
        .contentType(MediaType.APPLICATION_PROBLEM_JSON)
        .body(Problems.of(status, request.getRequestURI()));
  }

  // The route template and a message-free trace keep personal data out of the logs.
  private static void log(Exception ex, HttpServletRequest request) {
    LOG.error(
        "Unexpected error on {} {}{}", request.getMethod(), route(request), SafeStackTrace.of(ex));
  }

  // Errors of filters come before a route is chosen. Never the path: it may hold data.
  private static String route(HttpServletRequest request) {
    return Objects.toString(
        request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE), "(before routing)");
  }
}
