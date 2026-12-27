import { NumberText, splitNumber } from '@shared/number/number-text';

/** What an amount of a product is counted in. */
export type Unit = 'PCS' | 'G' | 'ML';

export const UNIT_NAMES: Record<Unit, string> = { PCS: 'szt.', G: 'g', ML: 'ml' };

const DECIMAL = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 3 });
// Quantities have at most 3 decimal places and, in forms, 9 digits before the comma.
const MAX_WHOLE_DIGITS = 9;
const MAX_DECIMALS = 3;

/** `1.5` and grams → `1,5 g`. */
export function formatQuantity(value: number, unit: Unit): string {
  return `${DECIMAL.format(value)}\u00a0${UNIT_NAMES[unit]}`;
}

/** The text a form field starts with: `1.5` → `1,5`. */
export function quantityText(value: number): string {
  return String(value).replace('.', ',');
}

function signed(text: string) {
  const [, sign, rest] = /^([-−]?)(.*)$/.exec(text.trim())!;
  const number = splitNumber(rest);
  const fits =
    number && number.whole.length <= MAX_WHOLE_DIGITS && number.fraction.length <= MAX_DECIMALS;
  return fits ? { sign: sign ? '-' : '', ...number } : null;
}

// "1.000" may be meant as one thousand or as one with three decimal places.
const isAmbiguous = (number: NumberText) =>
  number.separator === '.' && number.fraction.length === MAX_DECIMALS;

/** What somebody typed, such as `-2,5` → `-2.5`; `null` if it is not a quantity. */
export function parseQuantity(text: string): number | null {
  const number = signed(text);
  if (!number || isAmbiguous(number)) {
    return null;
  }
  return Number(`${number.sign}${number.whole}.${number.fraction || '0'}`);
}

/** A dot before three digits, which `parseQuantity` refuses; a comma says what is meant. */
export function ambiguousQuantity(text: string): boolean {
  const number = signed(text);
  return number !== null && isAmbiguous(number);
}
