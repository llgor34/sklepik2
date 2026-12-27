import { FormGroup, ValidationErrors } from '@angular/forms';
import { AppError } from '@core/errors/app-error';

const TEXTS: Record<string, string> = {
  required: 'Pole jest wymagane.',
  money: 'Wpisz kwotę, np. 12,50.',
  quantity: 'Wpisz liczbę, najwyżej 3 miejsca po przecinku.',
  ambiguous: 'Zamiast kropki wpisz przecinek, np. 1,5.',
  negative: 'Liczba nie może być ujemna.',
};

/** The Polish text for a control's errors; the backend's own text comes first. */
export function errorText(errors: ValidationErrors | null): string {
  if (!errors) {
    return '';
  }
  if (typeof errors['server'] === 'string') {
    return errors['server'];
  }
  if (errors['maxlength']) {
    return `Najwyżej ${errors['maxlength'].requiredLength} znaków.`;
  }
  return TEXTS[Object.keys(errors)[0]] ?? 'Nieprawidłowa wartość.';
}

/**
 * Puts the backend's `errors` next to their fields, where they stay until the value changes.
 * Returns the message to show for the whole form, or `null` if every error found its field.
 */
export function applyServerErrors(form: FormGroup, error: AppError): string | null {
  let placed = 0;
  for (const { field, message } of error.fieldErrors) {
    const control = form.get(field);
    if (control?.enabled) {
      control.setErrors({ server: message });
      control.markAsTouched();
      placed++;
    }
  }
  return placed > 0 && placed === error.fieldErrors.length ? null : error.message;
}
