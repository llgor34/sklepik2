import { formatMoney, moneyText, parseMoney } from './money';

const plain = (text: string) => text.replace(/\u00a0/g, ' ');

describe('formatMoney', () => {
  it.each([
    [1250, '12,50 zł'],
    [0, '0,00 zł'],
    [5, '0,05 zł'],
    [-5, '-0,05 zł'],
    [-1250, '-12,50 zł'],
    [123456, '1234,56 zł'],
    [999999999, '9 999 999,99 zł'],
  ])('shouldShow %i grosze as %s', (grosze, text) => {
    expect(plain(formatMoney(grosze))).toBe(text);
  });
});

describe('parseMoney', () => {
  it.each([
    ['12,50', 1250],
    ['12,5', 1250],
    ['12', 1200],
    ['0,05', 5],
    ['12.50', 1250],
    [' 1 234,56 zł ', 123456],
    ['0', 0],
    // Fractions of a złoty that binary numbers cannot hold exactly.
    ['1,13', 113],
    ['4,35', 435],
    ['9999999,99', 999999999],
    // Spaces, also non-breaking ones, separate thousands.
    ['1\u00a0234\u202f567,50', 123456750],
    ['12 000', 1200000],
  ])('shouldRead "%s" as %i grosze', (text, grosze) => {
    expect(parseMoney(text)).toBe(grosze);
  });
});

describe('what parseMoney refuses', () => {
  it.each([
    '',
    '-1',
    '1,234',
    '1.000',
    ',5',
    '5,',
    'abc',
    '1,2,3',
    '10000000',
    '1e3',
    '12 50',
    '1 00',
    '1  000',
    '1234 567',
    '1 000 00',
    '12, 5',
  ])('shouldRefuse "%s"', (text) => {
    expect(parseMoney(text)).toBeNull();
  });

  it.each([0, 1, 99, 100, 113, 999999999])('shouldReadBack %i from its field text', (grosze) => {
    expect(parseMoney(moneyText(grosze))).toBe(grosze);
  });
});
