import { CurrencyPipe, formatNumber } from '@angular/common';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PrimeNG } from 'primeng/config';
import { appConfig } from './app.config';

describe('appConfig', () => {
  beforeEach(() => TestBed.configureTestingModule(appConfig));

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
});
