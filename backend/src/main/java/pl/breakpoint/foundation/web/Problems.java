package pl.breakpoint.foundation.web;

import java.net.URI;
import java.net.URISyntaxException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;

/** Problem Details in the shape of the API contract. */
final class Problems {

  private Problems() {}

  static ProblemDetail of(HttpStatusCode status, String path) {
    HttpStatus known = HttpStatus.resolve(status.value());
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail(status));
    problem.setType(URI.create("about:blank"));
    problem.setTitle(known == null ? "Error" : known.getReasonPhrase());
    problem.setInstance(instance(path));
    problem.setProperty("code", known == null ? "ERROR" : known.name());
    return problem;
  }

  private static String detail(HttpStatusCode status) {
    if (status.is5xxServerError()) {
      return "Wystąpił nieoczekiwany błąd. Spróbuj ponownie później.";
    }
    return switch (status.value()) {
      case 400 -> "Nieprawidłowe żądanie.";
      case 404 -> "Nie znaleziono zasobu.";
      case 405 -> "Niedozwolona metoda żądania.";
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
