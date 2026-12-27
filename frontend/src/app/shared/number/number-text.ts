// What both the money and the quantity fields accept, apart from the sign: digits, spaces only
// between thousands (also non-breaking ones), and a comma or dot before the decimal places.
const NUMBER = /^(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:([,.])(\d+))?$/;

export interface NumberText {
  /** The digits before the separator, without spaces. */
  readonly whole: string;
  readonly separator: string | undefined;
  /** The digits after it; empty without a separator. */
  readonly fraction: string;
}

export function splitNumber(text: string): NumberText | null {
  const match = NUMBER.exec(text);
  if (!match) {
    return null;
  }
  const [, whole, separator, fraction = ''] = match;
  return { whole: whole.replace(/\D/g, ''), separator, fraction };
}
