import { AppError } from '@core/errors/app-error';

const PLURALS = new Intl.PluralRules('pl');
const MINUTES = { one: 'minutę', few: 'minuty', many: 'minut' };
const SECONDS = { one: 'sekundę', few: 'sekundy', many: 'sekund' };

function amount(count: number, forms: typeof MINUTES): string {
  const rule = PLURALS.select(count);
  return `${count} ${rule === 'one' || rule === 'few' ? forms[rule] : forms.many}`;
}

/** "za 5 minut"; minutes are rounded up, so that waiting that long is always enough. */
export function waitText(seconds: number | null): string {
  if (!seconds) {
    return 'za kilka minut';
  }
  return seconds < 60
    ? `za ${amount(seconds, SECONDS)}`
    : `za ${amount(Math.ceil(seconds / 60), MINUTES)}`;
}

export function loginErrorMessage(error: AppError): string {
  if (error.code === 'INVALID_CREDENTIALS') {
    return 'Nieprawidłowa nazwa użytkownika lub hasło.';
  }
  if (error.code === 'TOO_MANY_ATTEMPTS') {
    return `Zbyt wiele nieudanych prób. Spróbuj ponownie ${waitText(error.retryAfterSeconds)}.`;
  }
  return error.fieldErrors[0]?.message ?? error.message;
}
