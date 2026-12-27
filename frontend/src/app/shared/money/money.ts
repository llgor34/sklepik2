import { splitNumber } from '@shared/number/number-text';

// Money is whole grosze (spec §08). Text and grosze are converted with whole numbers only, never
// with fractions of a złoty, so nothing is rounded.

const ZLOTY = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 });
// Up to 9 999 999,99 zł, the largest amount the backend takes.
const MAX_ZLOTY_DIGITS = 7;

function parts(grosze: number) {
  const value = Math.abs(grosze);
  const rest = value % 100;
  return {
    sign: grosze < 0 ? '-' : '',
    zloty: (value - rest) / 100,
    grosze: String(rest).padStart(2, '0'),
  };
}

/** `1250` → `12,50 zł`. */
export function formatMoney(grosze: number): string {
  const amount = parts(grosze);
  return `${amount.sign}${ZLOTY.format(amount.zloty)},${amount.grosze}\u00a0zł`;
}

/** The text a form field starts with: `1250` → `12,50`. */
export function moneyText(grosze: number): string {
  const amount = parts(grosze);
  return `${amount.sign}${amount.zloty},${amount.grosze}`;
}

/** What somebody typed, such as `12,5` → `1250`; `null` if it is not an amount from 0. */
export function parseMoney(text: string): number | null {
  const amount = splitNumber(text.trim().replace(/\s*zł$/, ''));
  if (!amount || amount.whole.length > MAX_ZLOTY_DIGITS || amount.fraction.length > 2) {
    return null;
  }
  return Number(amount.whole) * 100 + Number(amount.fraction.padEnd(2, '0'));
}
