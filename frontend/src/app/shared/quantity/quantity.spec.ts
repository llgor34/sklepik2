import { ambiguousQuantity, formatQuantity, parseQuantity, quantityText } from './quantity';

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
    ['1.5', 1.5],
    ['1.25', 1.25],
    ['1,000', 1],
    ['1\u00a0000,5', 1000.5],
    ['−2', -2],
  ])('shouldRead "%s" as %d', (text, value) => {
    expect(parseQuantity(text)).toBe(value);
    expect(parseQuantity(quantityText(value))).toBe(value);
  });
});

describe('what parseQuantity refuses', () => {
  it.each([
    '',
    'a',
    '1,2345',
    '1000000000',
    '1,',
    '--1',
    '1e3',
    '12 50',
    '- 5',
    '1.000',
    '-12.500',
  ])('shouldRefuse "%s"', (text) => {
    expect(parseQuantity(text)).toBeNull();
  });

  it.each([
    ['1.000', true],
    ['-12.500', true],
    ['1 000.500', true],
    ['1,000', false],
    ['1.5', false],
    ['a.000', false],
  ])('shouldTellThat "%s" is ambiguous: %s', (text, ambiguous) => {
    expect(ambiguousQuantity(text)).toBe(ambiguous);
  });
});
