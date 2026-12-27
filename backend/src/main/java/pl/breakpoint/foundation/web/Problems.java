package pl.breakpoint.foundation.web;

import java.net.URI;
import java.net.URISyntaxException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import pl.breakpoint.foundation.ApiException;
import pl.breakpoint.foundation.StaleVersionException;

/** Problem Details in the shape of the API contract. */
final class Problems {

  private Problems() {}

  static ProblemDetail of(HttpStatusCode status, String path) {
    HttpStatus known = HttpStatus.resolve(status.value());
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail(status));
    problem.setType(URI.create("about:blank"));
    problem.setTitle(known == null ? "Error" : known.getReasonPhrase());
    problem.setInstance(instance(path));
    problem.setProperty("code", code(status));
    return problem;
  }

  static ProblemDetail of(ApiException error, String path) {
    ProblemDetail problem = of(error.status(), path);
    problem.setDetail(error.getMessage());
    problem.setProperty("code", error.code());
    if (!error.fields().isEmpty()) {
      problem.setProperty("errors", error.fields());
    }
    return problem;
  }

  // Part of the API contract, so not taken from Spring's constant names, which change.
  private static String code(HttpStatusCode status) {
    return switch (status.value()) {
      case 400 -> "BAD_REQUEST";
      case 401 -> "UNAUTHENTICATED";
      case 403 -> "FORBIDDEN";
      case 404 -> "NOT_FOUND";
      case 405 -> "METHOD_NOT_ALLOWED";
      case 406 -> "NOT_ACCEPTABLE";
      case 409 -> "CONFLICT";
      case 413 -> "PAYLOAD_TOO_LARGE";
      case 415 -> "UNSUPPORTED_MEDIA_TYPE";
      case 429 -> "TOO_MANY_ATTEMPTS";
      case 500 -> "INTERNAL_SERVER_ERROR";
      case 503 -> "SERVICE_UNAVAILABLE";
      default -> "ERROR";
    };
  }

  private static String detail(HttpStatusCode status) {
    if (status.is5xxServerError()) {
      return "Wystąpił nieoczekiwany błąd. Spróbuj ponownie później.";
    }
    return switch (status.value()) {
      case 400 -> "Nieprawidłowe żądanie.";
      case 401 -> "Zaloguj się, aby kontynuować.";
      case 403 -> "Brak uprawnień do tej operacji.";
      case 404 -> "Nie znaleziono zasobu.";
      case 405 -> "Niedozwolona metoda żądania.";
      case 409 -> StaleVersionException.DETAIL;
      case 413 -> "Żądanie jest zbyt duże.";
      case 415 -> "Nieobsługiwany format danych.";
      default -> "Nie udało się przetworzyć żądania.";
    };
  }

  private static URI instance(String path) {
    try {
      return new URI(path);
    } catch (URISyntaxException e) {
      // A path that is not a valid URI must not break the error response.
      return URI.create("/");
    }
  }
}
