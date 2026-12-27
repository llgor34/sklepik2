import { Component, inject, input, OnInit, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { toAppError } from '@core/errors/to-app-error';
import { FormDialog } from '@shared/form/form-dialog';
import { applyServerErrors } from '@shared/form/form-errors';
import { FormField } from '@shared/form/form-field';
import { UNIT_NAMES, Unit } from '@shared/quantity/quantity';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Categories } from './categories';
import { CategoryForm } from './category-form';
import { Category, Product, ProductApi } from './product-api';
import { formValues, productForm, toInput } from './product-form-model';
import { costBase, TAX_OPTIONS, UNIT_OPTIONS } from './product-labels';

/** Adds a product, or changes the one given. */
@Component({
  imports: [
    ButtonDirective,
    CategoryForm,
    FormDialog,
    FormField,
    InputText,
    ReactiveFormsModule,
    Select,
  ],
  selector: 'app-product-dialog',
  styleUrl: './product-dialog.css',
  templateUrl: './product-dialog.html',
})
export class ProductDialog implements OnInit {
  private readonly api = inject(ProductApi);
  private readonly dialog = viewChild.required(FormDialog);
  protected readonly categories = inject(Categories);

  /** The row chosen in the list; the form is filled with what is stored now. */
  readonly product = input<Product | null>(null);
  readonly saved = output<Product>();
  /** `true` if the list shows something that is no longer stored. */
  readonly closed = output<boolean>();

  protected readonly form = productForm(inject(FormBuilder));
  protected readonly unit = signal<Unit>('PCS');
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly conflict = signal(false);
  protected readonly addingCategory = signal(false);
  protected readonly units = [...UNIT_OPTIONS];
  protected readonly taxes = [...TAX_OPTIONS];
  protected readonly unitName = () => UNIT_NAMES[this.unit()];
  protected readonly costLabel = () => `Koszt ${costBase(this.unit())} (zł)`;

  /** What the form was filled from; its version goes back with the change. */
  private current: Product | null = null;
  private outdated = false;

  constructor() {
    this.form.controls.unit.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((unit) => this.showUnit(unit));
  }

  ngOnInit(): void {
    if (this.product()) {
      this.load();
    }
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.get(this.product()!.id).subscribe({
      next: (product) => {
        this.fill(product);
        this.loading.set(false);
      },
      error: (failure: unknown) => {
        this.loading.set(false);
        this.loadError.set(toAppError(failure).message);
      },
    });
  }

  protected close(): void {
    this.closed.emit(this.outdated);
  }

  protected submit(): void {
    this.error.set(null);
    this.conflict.set(false);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.dialog().focusFirstError();
      return;
    }
    this.saving.set(true);
    const input = toInput(this.form, this.current?.version);
    const request = this.current ? this.api.change(this.current.id, input) : this.api.add(input);
    request.subscribe({
      next: (product) => this.saved.emit(product),
      error: (failure: unknown) => this.showFailure(failure),
    });
  }

  /** After a conflict: the changes typed are replaced by what is stored now. */
  protected loadCurrent(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.api.get(this.current!.id).subscribe({
      next: (product) => {
        this.fill(product);
        this.error.set(null);
        this.conflict.set(false);
        this.saving.set(false);
        // The button that was pressed goes away with the next rendering.
        setTimeout(() => this.dialog().placeFocus());
      },
      error: (failure: unknown) => this.showFailure(failure),
    });
  }

  protected choose(category: Category): void {
    this.form.controls.categoryId.setValue(category.id);
    this.form.controls.categoryId.markAsDirty();
    this.addingCategory.set(false);
  }

  private fill(product: Product): void {
    this.current = product;
    this.form.reset(formValues(product));
    this.showUnit(product.unit);
  }

  // Only pieces have a selling price; a disabled control is neither checked nor shown.
  private showUnit(unit: Unit): void {
    this.unit.set(unit);
    const price = this.form.controls.price;
    if (unit === 'PCS') {
      price.enable();
    } else {
      price.disable();
    }
  }

  private showFailure(failure: unknown): void {
    const error = toAppError(failure);
    this.saving.set(false);
    this.conflict.set(error.code === 'CONFLICT' && this.current !== null);
    this.outdated ||= this.conflict();
    this.error.set(applyServerErrors(this.form, error));
    this.dialog().focusFirstError();
  }
}
