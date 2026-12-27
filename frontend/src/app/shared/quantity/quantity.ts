/** What an amount of a product is counted in. */
export type Unit = 'PCS' | 'G' | 'ML';

export const UNIT_NAMES: Record<Unit, string> = { PCS: 'szt.', G: 'g', ML: 'ml' };

const DECIMAL = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 3 });
// Quantities have at most 3 decimal places and, in forms, 9 digits before the comma.
const QUANTITY = /^-?\d{1,9}(?:\.\d{1,3})?$/;

/** `1.5` and grams → `1,5 g`. */
export function formatQuantity(value: number, unit: Unit): string {
  return `${DECIMAL.format(value)}\u00a0${UNIT_NAMES[unit]}`;
}

/** The text a form field starts with: `1.5` → `1,5`. */
export function quantityText(value: number): string {
  return String(value).replace('.', ',');
}

/** What somebody typed, such as `-2,5` → `-2.5`; `null` if it is not a quantity. */
export function parseQuantity(text: string): number | null {
  const plain = text.replace(/\s/g, '').replace(',', '.').replace('−', '-');
  return QUANTITY.test(plain) ? Number(plain) : null;
}
