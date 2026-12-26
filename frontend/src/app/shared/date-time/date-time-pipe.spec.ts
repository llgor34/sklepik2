import { DateTimePipe } from '@shared/date-time/date-time-pipe';

describe('DateTimePipe', () => {
  const pipe = new DateTimePipe();

  it('shouldShowWarsawTime_whenWinter', () => {
    expect(pipe.transform('2026-12-13T13:05:00Z')).toBe('13.12.2026 14:05');
  });

  it('shouldShowWarsawSummerTime_whenSummer', () => {
    expect(pipe.transform('2026-07-13T12:05:00Z')).toBe('13.07.2026 14:05');
  });

  it('shouldShowNextYearAndZeroHour_whenNewYearInWarsaw', () => {
    expect(pipe.transform('2026-12-31T23:00:00Z')).toBe('01.01.2027 00:00');
  });

  it.each([null, undefined])('shouldBeEmpty_when%s', (value) => {
    expect(pipe.transform(value)).toBe('');
  });

  it.each(['', 'wczoraj'])('shouldBeEmpty_whenInvalidText "%s"', (value) => {
    expect(pipe.transform(value)).toBe('');
  });
});
