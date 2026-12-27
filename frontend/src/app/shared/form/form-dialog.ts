import { Component, ElementRef, inject, input, OnDestroy, output, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Message } from 'primeng/message';
import { UnsavedChanges } from './unsaved-changes';

/**
 * Adding and editing over a list; full screen on phones. It exists while it is open:
 * `@if (editing()) { <app-form-dialog …/> }`. Content: one `app-field` per row, and optionally
 * buttons with the attribute `errorActions`, shown under the general error.
 */
@Component({
  imports: [ButtonDirective, Dialog, Message],
  selector: 'app-form-dialog',
  styleUrl: './form-dialog.css',
  templateUrl: './form-dialog.html',
  host: { '(window:beforeunload)': 'holdUnload($event)' },
})
export class FormDialog implements OnDestroy {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly opener = document.activeElement as HTMLElement | null;

  readonly heading = input.required<string>();
  readonly form = input.required<FormGroup>();
  readonly saving = input(false);
  /** An error that belongs to no single field. */
  readonly error = input<string | null>(null);

  /** "Zapisz" was pressed; the parent checks and sends the form. */
  readonly save = output<void>();
  /** Closing is wanted, and nothing is lost that somebody wanted to keep. */
  readonly closed = output<void>();

  protected readonly asking = signal(false);
  private answer: ((discard: boolean) => void) | null = null;
  private readonly unregister = inject(UnsavedChanges).register(() => this.mayClose());

  ngOnDestroy(): void {
    this.answer?.(false);
    this.unregister();
    // Back to what opened the dialog, for the keyboard.
    setTimeout(() => this.opener?.isConnected && this.opener.focus());
  }

  /** After the next rendering: the field with the first error. */
  focusFirstError(): void {
    setTimeout(() =>
      this.element.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
    );
  }

  mayClose(): Promise<boolean> {
    if (!this.form().dirty) {
      return Promise.resolve(true);
    }
    this.answer?.(false);
    this.asking.set(true);
    setTimeout(() => this.element.nativeElement.querySelector<HTMLElement>('.keep')?.focus());
    return new Promise((resolve) => (this.answer = resolve));
  }

  protected async close(): Promise<void> {
    if (await this.mayClose()) {
      this.closed.emit();
    }
  }

  protected reply(discard: boolean): void {
    this.asking.set(false);
    this.answer?.(discard);
    this.answer = null;
  }

  protected escape(event: Event): void {
    // An open list of options closes first.
    if (!event.defaultPrevented && !this.saving()) {
      event.preventDefault();
      void this.close();
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (!this.saving()) {
      this.asking.set(false);
      this.save.emit();
    }
  }

  protected holdUnload(event: Event): void {
    if (this.form().dirty) {
      event.preventDefault();
    }
  }
}
