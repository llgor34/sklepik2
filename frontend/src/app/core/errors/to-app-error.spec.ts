import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { AppError, ERROR_MESSAGES } from '@core/errors/app-error';
import { toAppError } from '@core/errors/to-app-error';

const http = (status: number, error: unknown) =>
  toAppError(new HttpErrorResponse({ status, error }));

const problem = (extra: object = {}) => ({
  type: 'about:blank',
  title: 'Not Found',
  status: 404,
  detail: 'Nie znaleziono zasobu.',
  instance: '/api/v1/missing',
  code: 'NOT_FOUND',
  ...extra,
});

describe('toAppError with problem details', () => {
  it('shouldKeepDetailAsMessage_whenProblemDetails', () => {
    const error = http(404, problem());

    expect(error.kind).toBe('api');
    expect(error.message).toBe('Nie znaleziono zasobu.');
    expect(error.status).toBe(404);
  });

  it('shouldKeepCode_whenProblemDetails', () => {
    expect(http(404, problem()).code).toBe('NOT_FOUND');
  });

  it('shouldKeepFieldErrors_whenValidationFails', () => {
    const errors = [{ field: 'name', message: 'Pole jest wymagane.' }];

    expect(http(400, problem({ status: 400, errors })).fieldErrors).toEqual(errors);
  });

  it('shouldHaveNoFieldErrors_whenErrorsOmitted', () => {
    expect(http(404, problem()).fieldErrors).toEqual([]);
  });

  it.each([undefined, ''])('shouldUseGenericMessage_whenDetailIs "%s"', (detail) => {
    expect(http(404, problem({ detail })).message).toBe(ERROR_MESSAGES.unexpected);
  });
});

describe('toAppError with malformed problem details', () => {
  it('shouldUseGenericMessage_whenDetailIsNotText', () => {
    expect(http(404, problem({ detail: { text: 'x' } })).message).toBe(ERROR_MESSAGES.unexpected);
  });

  it('shouldHaveNoCode_whenCodeIsNotText', () => {
    expect(http(404, problem({ code: 7 })).code).toBeNull();
  });

  it.each(['name', {}, null])('shouldHaveNoFieldErrors_whenErrorsIs %o', (errors) => {
    expect(http(400, problem({ errors })).fieldErrors).toEqual([]);
  });

  it('shouldDropBrokenEntries_whenErrorsHoldsThem', () => {
    const good = { field: 'name', message: 'Pole jest wymagane.' };
    const errors = [null, 'x', { field: 'age' }, good];

    expect(http(400, problem({ errors })).fieldErrors).toEqual([good]);
  });

  it.each([null, 'text', {}, { title: 'Not Found' }, { status: 404 }])(
    'shouldUseGenericMessage_whenBodyIs %o',
    (body) => {
      const error = http(404, body);

      expect(error.kind).toBe('unexpected');
      expect(error.message).toBe(ERROR_MESSAGES.unexpected);
    },
  );
});

describe('toAppError without problem details', () => {
  it('shouldReportNetwork_whenStatusIsZero', () => {
    const error = http(0, new ProgressEvent('error'));

    expect(error.kind).toBe('network');
    expect(error.message).toBe(ERROR_MESSAGES.network);
    expect(error.status).toBe(0);
  });

  it.each([500, 502, 504])('shouldReportUnavailable_whenNonJson%i', (status) => {
    const error = http(status, '<html>Bad Gateway</html>');

    expect(error.kind).toBe('unavailable');
    expect(error.message).toContain('Serwer jest chwilowo niedostępny');
  });

  it('shouldReportInvalidResponse_whenSuccessStatusBodyCannotBeParsed', () => {
    const error = http(200, { error: new SyntaxError(), text: '<!doctype html>' });

    expect(error.kind).toBe('invalid-response');
    expect(error.message).toBe(ERROR_MESSAGES['invalid-response']);
  });

  it('shouldKeepSameError_whenAlreadyAppError', () => {
    const original = new AppError('network', ERROR_MESSAGES.network);

    expect(toAppError(original)).toBe(original);
  });

  it('shouldHideTechnicalText_whenUnknownError', () => {
    const error = toAppError(new TypeError('x is undefined'));

    expect(error.kind).toBe('unexpected');
    expect(error.message).toBe(ERROR_MESSAGES.unexpected);
  });
});

describe('toAppError with Retry-After', () => {
  const tooMany = (headers: Record<string, string>) =>
    toAppError(
      new HttpErrorResponse({
        status: 429,
        error: problem({ status: 429 }),
        headers: new HttpHeaders(headers),
      }),
    );

  it('shouldKeepSeconds_whenHeaderIsANumber', () => {
    expect(tooMany({ 'Retry-After': '300' }).retryAfterSeconds).toBe(300);
  });

  it.each<Record<string, string>>([{}, { 'Retry-After': 'soon' }, { 'Retry-After': '-1' }])(
    'shouldHaveNoWait_whenHeadersAre %o',
    (headers) => {
      expect(tooMany(headers).retryAfterSeconds).toBeNull();
    },
  );
});
