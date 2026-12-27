import { Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { map, startWith, switchMap } from 'rxjs';
import { errorText } from './form-errors';

/**
 * One field of a form: its label, the input put inside and its error. The input takes over
 * `error()` for `invalid` and `aria-invalid`, and `errorId()` for `aria-describedby`.
 */
@Component({
  selector: 'app-field',
  styleUrl: './form-field.css',
  template: `
    <label [attr.for]="fieldId()" [id]="fieldId() + '-label'">{{ label() }}</label>
    <ng-content />
    @if (error()) {
      <p class="error" [id]="errorId()">
        <span class="pi pi-times-circle" aria-hidden="true"></span> {{ error() }}
      </p>
    }
  `,
})
export class FormField {
  readonly label = input.required<string>();
  readonly fieldId = input.required<string>();
  readonly control = input.required<AbstractControl>();

  private readonly changes = toSignal(
    toObservable(this.control).pipe(
      // A new object for every event, so that the error is read again.
      switchMap((control) =>
        control.events.pipe(
          startWith(null),
          map(() => ({ control })),
        ),
      ),
    ),
  );

  /** Empty until the field was left or the form was sent. */
  readonly error = computed(() => {
    const control = this.changes()?.control;
    return control && control.invalid && control.touched ? errorText(control.errors) : '';
  });
  readonly errorId = computed(() => (this.error() ? `${this.fieldId()}-error` : null));
}
