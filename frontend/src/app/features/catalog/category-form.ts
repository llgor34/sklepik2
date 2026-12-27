import { Component, inject, output, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toAppError } from '@core/errors/to-app-error';
import { applyServerErrors } from '@shared/form/form-errors';
import { FormDialog } from '@shared/form/form-dialog';
import { FormField } from '@shared/form/form-field';
import { requiredText } from '@shared/form/validators';
import { InputText } from 'primeng/inputtext';
import { Categories } from './categories';
import { Category } from './product-api';

@Component({
  imports: [FormDialog, FormField, InputText, ReactiveFormsModule],
  selector: 'app-category-form',
  template: `
    <app-form-dialog
      heading="Nowa kategoria"
      [form]="form"
      [saving]="saving()"
      [error]="error()"
      (save)="submit()"
      (closed)="closed.emit()"
    >
      <app-field #name label="Nazwa" fieldId="category-name" [control]="form.controls.name">
        <input
          pInputText
          id="category-name"
          maxlength="100"
          autocomplete="off"
          [formControl]="form.controls.name"
          [invalid]="!!name.error()"
          [attr.aria-invalid]="!!name.error()"
          [attr.aria-describedby]="name.errorId()"
        />
      </app-field>
    </app-form-dialog>
  `,
})
export class CategoryForm {
  private readonly categories = inject(Categories);
  private readonly dialog = viewChild.required(FormDialog);

  readonly saved = output<Category>();
  readonly closed = output<void>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [requiredText, Validators.maxLength(100)]],
  });
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.dialog().focusFirstError();
      return;
    }
    this.saving.set(true);
    this.categories.add(this.form.controls.name.value.trim()).subscribe({
      next: (category) => this.saved.emit(category),
      error: (failure: unknown) => {
        this.saving.set(false);
        this.error.set(applyServerErrors(this.form, toAppError(failure)));
        this.dialog().focusFirstError();
      },
    });
  }
}
