import { FormControl, FormGroup, Validators } from '@angular/forms';
import { AppError } from '@core/errors/app-error';
import { applyServerErrors, errorText } from './form-errors';
import { moneyAmount, quantityAmount, requiredText } from './validators';

const refused = (...fields: string[]) =>
  new AppError('api', 'Popraw zaznaczone pola.', {
    status: 400,
    fieldErrors: fields.map((field) => ({ field, message: `${field} zajęty.` })),
  });

const form = () =>
  new FormGroup({
    code: new FormControl('a', Validators.required),
    price: new FormControl({ value: '', disabled: true }),
  });

describe('applyServerErrors', () => {
  it('shouldPutTheErrorOnItsFieldUntilTheValueChanges', () => {
    const group = form();

    expect(applyServerErrors(group, refused('code'))).toBeNull();

    expect(errorText(group.controls.code.errors)).toBe('code zajęty.');
    expect(group.controls.code.touched).toBe(true);
    group.controls.code.setValue('b');
    expect(group.controls.code.errors).toBeNull();
  });

  it.each([[['code', 'version']], [['price']], [[]]])(
    'shouldGiveTheGeneralMessage_whenAnErrorHasNoFieldOnScreen %o',
    (fields) => {
      expect(applyServerErrors(form(), refused(...fields))).toBe('Popraw zaznaczone pola.');
    },
  );
});

describe('field validators', () => {
  const text = (validator: typeof requiredText, value: string) =>
    errorText(validator(new FormControl(value)));

  it.each([
    [requiredText, '  ', 'Pole jest wymagane.'],
    [moneyAmount, '1,234', 'Wpisz kwotę, np. 12,50.'],
    [quantityAmount({ negative: true }), 'x', 'Wpisz liczbę, najwyżej 3 miejsca po przecinku.'],
    [quantityAmount({ negative: false }), '-1', 'Liczba nie może być ujemna.'],
    [quantityAmount({ negative: true }), '1.000', 'Zamiast kropki wpisz przecinek, np. 1,5.'],
  ])('shouldExplainInPolish', (validator, value, message) => {
    expect(text(validator, value)).toBe(message);
  });

  it.each([
    [moneyAmount, ''],
    [moneyAmount, '12,50'],
    [quantityAmount({ negative: true }), '-1,5'],
    [quantityAmount({ negative: false }), ''],
  ])('shouldAccept', (validator, value) => {
    expect(text(validator, value)).toBe('');
  });
});
