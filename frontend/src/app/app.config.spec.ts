import { CurrencyPipe, formatNumber } from '@angular/common';
import { FetchBackend, HttpBackend, HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppError } from '@core/errors/app-error';
import { BreakPointPreset } from '@core/theme/breakpoint-preset';
import { PrimeNG } from 'primeng/config';
import { firstValueFrom } from 'rxjs';
import { appConfig } from './app.config';

describe('appConfig', () => {
  // The testing backend comes last, so it replaces only the transport of the app's HttpClient.
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    }),
  );

  it('shouldUsePolishNumberFormat_whenFormatting', () => {
    expect(TestBed.inject(LOCALE_ID)).toBe('pl');
    expect(formatNumber(12.5, TestBed.inject(LOCALE_ID), '1.2-2')).toBe('12,50');
  });

  it('shouldShowZloty_whenNoCurrencyGiven', () => {
    const currency = TestBed.inject(DEFAULT_CURRENCY_CODE);
    const pipe = new CurrencyPipe(TestBed.inject(LOCALE_ID), currency);

    expect(currency).toBe('PLN');
    expect(pipe.transform(12.5, undefined, 'symbol-narrow')?.replace(/\s/g, ' ')).toBe('12,50 zł');
  });

  it('shouldUsePolishTexts_whenPrimeNgStarts', () => {
    const { accept, reject } = TestBed.inject(PrimeNG).translation;

    expect([accept, reject]).toEqual(['Tak', 'Nie']);
  });

  it('shouldFailWithAppError_whenRequestFails', async () => {
    const response = firstValueFrom(TestBed.inject(HttpClient).get('/api/v1/missing'));
    TestBed.inject(HttpTestingController)
      .expectOne('/api/v1/missing')
      .error(new ProgressEvent('error'));

    await expect(response).rejects.toBeInstanceOf(AppError);
  });
});

describe('appConfig transport', () => {
  // `keepalive`, which keeps a refresh alive across a reload, works only with fetch.
  it('shouldUseFetch_whenSendingRequests', () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });

    expect(TestBed.inject(HttpBackend)).toBeInstanceOf(FetchBackend);
  });
});

describe('appConfig theme', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [...appConfig.providers] }));

  it('shouldUseDarkBreakPointTheme_whenPrimeNgStarts', () => {
    expect(TestBed.inject(PrimeNG).theme()).toMatchObject({
      preset: BreakPointPreset,
      options: { darkModeSelector: '.app-dark' },
    });
  });
});
