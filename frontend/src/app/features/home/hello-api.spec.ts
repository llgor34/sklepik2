import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HelloApi } from '@features/home/hello-api';
import { firstValueFrom } from 'rxjs';

const HELLO = { message: 'Witaj w BreakPoint', serverTime: '2026-12-23T14:05:00+01:00' };

function getHello(body: object | string | null) {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const response = firstValueFrom(TestBed.inject(HelloApi).getHello());
  const pending = TestBed.inject(HttpTestingController).expectOne('/api/v1/hello');
  const method = pending.request.method;
  pending.flush(body);
  return { response, method };
}

describe('HelloApi', () => {
  it('shouldGetHello_whenCalled', async () => {
    const { response, method } = getHello(HELLO);

    expect(method).toBe('GET');
    await expect(response).resolves.toEqual(HELLO);
  });

  it.each(['2026-12-23T13:05:00Z', '2026-12-23T08:05:00-05:00'])(
    'shouldAcceptServerTime_whenItHasOffset %s',
    async (serverTime) => {
      const { response } = getHello({ ...HELLO, serverTime });

      await expect(response).resolves.toMatchObject({ serverTime });
    },
  );

  it.each([
    null,
    'Witaj',
    {},
    { message: HELLO.message },
    { serverTime: HELLO.serverTime },
    { ...HELLO, message: 1 },
    { ...HELLO, serverTime: 1 },
    { ...HELLO, serverTime: 'teraz' },
    { ...HELLO, serverTime: '2026-12-23T14:05:00' },
    { ...HELLO, serverTime: '1' },
  ])('shouldRejectAsInvalidResponse_whenBodyIs %o', async (body) => {
    const { response } = getHello(body);

    await expect(response).rejects.toMatchObject({ kind: 'invalid-response' });
  });
});
