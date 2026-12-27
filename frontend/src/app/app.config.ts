import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import localePl from '@angular/common/locales/pl';
import {
  ApplicationConfig,
  DEFAULT_CURRENCY_CODE,
  LOCALE_ID,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withRouterConfig } from '@angular/router';
import { authInterceptor } from '@core/auth/auth-interceptor';
import { errorInterceptor } from '@core/errors/error-interceptor';
import { BreakPointPreset } from '@core/theme/breakpoint-preset';
import { pl } from 'primelocale/js/pl.js';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';

registerLocaleData(localePl);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      // A refused "back" then leaves the browser's history as it was.
      withRouterConfig({ canceledNavigationResolution: 'computed' }),
    ),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor, errorInterceptor])),
    providePrimeNG({
      theme: {
        preset: BreakPointPreset,
        // The application is dark only: index.html always carries the class.
        options: { darkModeSelector: '.app-dark', cssLayer: { name: 'primeng', order: 'primeng' } },
      },
      translation: pl,
    }),
    { provide: LOCALE_ID, useValue: 'pl' },
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'PLN' },
  ],
};
