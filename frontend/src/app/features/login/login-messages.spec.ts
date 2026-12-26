import { waitText } from './login-messages';

describe('waitText', () => {
  it.each([
    [1, 'za 1 sekundę'],
    [3, 'za 3 sekundy'],
    [12, 'za 12 sekund'],
    [59, 'za 59 sekund'],
    [60, 'za 1 minutę'],
    [61, 'za 2 minuty'],
    [240, 'za 4 minuty'],
    [300, 'za 5 minut'],
    [720, 'za 12 minut'],
    [1320, 'za 22 minuty'],
    [null, 'za kilka minut'],
    [0, 'za kilka minut'],
  ])('shouldSayHowLong_whenSecondsAre %o', (seconds, text) => {
    expect(waitText(seconds)).toBe(text);
  });
});
