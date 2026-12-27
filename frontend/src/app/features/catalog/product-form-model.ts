import { FormBuilder, Validators } from '@angular/forms';
import { moneyAmount, quantityAmount, requiredText } from '@shared/form/validators';
import { moneyText, parseMoney } from '@shared/money/money';
import { parseQuantity, quantityText, Unit } from '@shared/quantity/quantity';
import { Product, ProductInput, TaxRate } from './product-api';

/** The names of the controls are the backend's field names, so that its errors find them. */
export function productForm(builder: FormBuilder) {
  return builder.nonNullable.group({
    name: ['', [requiredText, Validators.maxLength(100)]],
    code: ['', [requiredText, Validators.maxLength(64)]],
    categoryId: builder.control<number | null>(null, Validators.required),
    unit: builder.nonNullable.control<Unit>('PCS'),
    price: ['', [requiredText, moneyAmount]],
    cost: ['', [requiredText, moneyAmount]],
    // No default: a wrong tax rate must not be saved by not looking.
    taxRate: builder.control<TaxRate | null>(null, Validators.required),
    stock: ['0', [requiredText, quantityAmount({ negative: true })]],
    lowStockLimit: ['', quantityAmount({ negative: false })],
  });
}

export type ProductForm = ReturnType<typeof productForm>;

export function formValues(product: Product) {
  return {
    name: product.name,
    code: product.code,
    categoryId: product.category.id,
    unit: product.unit,
    price: product.price === null ? '' : moneyText(product.price),
    cost: moneyText(product.cost),
    taxRate: product.taxRate,
    stock: quantityText(product.stock),
    lowStockLimit: product.lowStockLimit === null ? '' : quantityText(product.lowStockLimit),
  };
}

/** Only for a valid form. */
export function toInput(form: ProductForm, version: number | undefined): ProductInput {
  const value = form.getRawValue();
  const limit = value.lowStockLimit.trim();
  return {
    name: value.name.trim(),
    code: value.code.trim(),
    categoryId: value.categoryId!,
    unit: value.unit,
    price: value.unit === 'PCS' ? parseMoney(value.price) : null,
    cost: parseMoney(value.cost)!,
    taxRate: value.taxRate!,
    stock: parseQuantity(value.stock)!,
    lowStockLimit: limit ? parseQuantity(limit) : null,
    version,
  };
}
