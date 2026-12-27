import { formatQuantity, parseQuantity, quantityText } from './quantity';

describe('quantities', () => {
  it.each([
    [1.5, 'G', '1,5 g'],
    [-2, 'PCS', '-2 szt.'],
    [0.001, 'ML', '0,001 ml'],
  ] as const)('shouldShow %d %s as %s', (value, unit, text) => {
    expect(formatQuantity(value, unit).replace(/\u00a0/g, ' ')).toBe(text);
  });

  it.each([
    ['1,5', 1.5],
    ['-2,125', -2.125],
    ['0', 0],
    ['1 000', 1000],
    ['999999999,999', 999999999.999],
  ])('shouldRead "%s" as %d', (text, value) => {
    expect(parseQuantity(text)).toBe(value);
    expect(parseQuantity(quantityText(value))).toBe(value);
  });

  it.each(['', 'a', '1,2345', '1000000000', '1,', '--1', '1e3'])('shouldRefuse "%s"', (text) => {
    expect(parseQuantity(text)).toBeNull();
  });
});
