import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { parseMoney } from '@shared/money/money';
import { ambiguousQuantity, parseQuantity } from '@shared/quantity/quantity';

// The fields hold text; an empty one is left to `requiredText`.

export const requiredText: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  String(control.value ?? '').trim() ? null : { required: true };

export const moneyAmount: ValidatorFn = (control) => {
  const text = String(control.value ?? '').trim();
  return !text || parseMoney(text) !== null ? null : { money: true };
};

export function quantityAmount(options: { negative: boolean }): ValidatorFn {
  return (control) => {
    const text = String(control.value ?? '').trim();
    if (!text) {
      return null;
    }
    if (ambiguousQuantity(text)) {
      return { ambiguous: true };
    }
    const value = parseQuantity(text);
    if (value === null) {
      return { quantity: true };
    }
    return !options.negative && value < 0 ? { negative: true } : null;
  };
}
