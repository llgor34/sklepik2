import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppError } from '@core/errors/app-error';
import { errorInterceptor } from '@core/errors/error-interceptor';
import { firstValueFrom } from 'rxjs';

function request() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([errorInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  const response = firstValueFrom(TestBed.inject(HttpClient).get('/api/v1/missing'));
  const pending = TestBed.inject(HttpTestingController).expectOne('/api/v1/missing');
  return { response, pending };
}

describe('errorInterceptor', () => {
  it('shouldFailWithAppError_whenServerReturnsProblemDetails', async () => {
    const { response, pending } = request();

    pending.flush(
      { title: 'Not Found', status: 404, detail: 'Nie znaleziono zasobu.', instance: '/x' },
      { status: 404, statusText: 'Not Found' },
    );

    const error = await response.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).message).toBe('Nie znaleziono zasobu.');
  });

  it('shouldFailWithNetworkError_whenRequestNeverArrives', async () => {
    const { response, pending } = request();

    pending.error(new ProgressEvent('error'));

    await expect(response).rejects.toMatchObject({ kind: 'network', status: 0 });
  });

  it('shouldPassBodyThrough_whenRequestSucceeds', async () => {
    const { response, pending } = request();

    pending.flush({ ok: true });

    await expect(response).resolves.toEqual({ ok: true });
  });
});
