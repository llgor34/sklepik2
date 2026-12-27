import {
  afterRenderEffect,
  Component,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormGroup } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Message } from 'primeng/message';
import { UnsavedChanges } from './unsaved-changes';

/**
 * Adding and editing over a list; full screen on phones. It exists while it is open:
 * `@if (editing()) { <app-form-dialog …/> }`. Content: one `app-field` per row, and optionally
 * buttons with the attribute `errorActions`, shown under the general error. While `loading` or
 * `loadError`, the content is hidden; while `saving`, it is blocked and the dialog cannot be left.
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
  /** What the form is filled from is on its way, or could not be fetched. */
  readonly loading = input(false);
  readonly loadError = input<string | null>(null);

  /** "Zapisz" was pressed; the parent checks and sends the form. */
  readonly save = output<void>();
  /** "Spróbuj ponownie" after `loadError`. */
  readonly retry = output<void>();
  /** Closing is wanted, and nothing is lost that somebody wanted to keep. */
  readonly closed = output<void>();

  protected readonly asking = signal(false);
  /** Somebody wanted to leave while the answer to a save was still awaited. */
  protected readonly waiting = signal(false);
  private answer: ((discard: boolean) => void) | null = null;
  private askedFrom: Element | null = null;
  private readonly unregister = inject(UnsavedChanges).register({
    mayClose: () => this.mayClose(),
    close: () => this.closed.emit(),
  });

  constructor() {
    afterRenderEffect(() => {
      this.loading();
      this.loadError();
      untracked(() => this.placeFocus());
    });
  }

  ngOnDestroy(): void {
    this.answer?.(false);
    this.unregister();
    // Back to what opened the dialog, for the keyboard.
    setTimeout(() => this.opener?.isConnected && this.opener.focus());
  }

  /**
   * The first field, unless somebody already chose a place in the form. While there are no fields,
   * the form itself, so that Escape works.
   */
  placeFocus(): void {
    const form = this.find('form');
    const active = document.activeElement;
    if (!form || (active !== form && form.contains(active))) {
      return;
    }
    const ready = !this.loading() && !this.loadError();
    (ready ? (this.focusable('.fields') ?? form) : form).focus();
  }

  /** After the next rendering: the field with the first error. */
  focusFirstError(): void {
    setTimeout(() => this.focusable('app-field.has-error')?.focus());
  }

  mayClose(): Promise<boolean> {
    if (this.saving()) {
      this.waiting.set(true);
      return Promise.resolve(false);
    }
    if (!this.form().dirty) {
      return Promise.resolve(true);
    }
    if (!this.asking()) {
      this.askedFrom = document.activeElement;
    }
    this.answer?.(false);
    this.asking.set(true);
    setTimeout(() => this.find('.keep')?.focus());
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
    if (!discard) {
      this.returnFocus();
    }
  }

  protected escape(event: Event): void {
    // An open list of options closes first.
    if (!event.defaultPrevented) {
      event.preventDefault();
      void this.close();
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.saving() || this.loading() || this.loadError()) {
      return;
    }
    // The fields are blocked while saving, which would drop the focus of one of them.
    if (this.find('.fields')?.contains(document.activeElement)) {
      (this.find('.save') ?? this.find('form'))?.focus();
    }
    this.waiting.set(false);
    if (this.asking()) {
      this.reply(false);
    }
    this.save.emit();
  }

  protected retryLoad(): void {
    // The button goes away.
    this.find('form')?.focus();
    this.retry.emit();
  }

  protected holdUnload(event: Event): void {
    if (this.form().dirty || this.saving()) {
      event.preventDefault();
    }
  }

  // The buttons of the question are gone; "Anuluj" is a new one.
  private returnFocus(): void {
    const from = this.askedFrom as HTMLElement | null;
    setTimeout(() => {
      const kept = from?.isConnected && this.find('form')?.contains(from);
      (kept ? from : this.find('.cancel'))?.focus();
    });
  }

  private find(selector: string): HTMLElement | null {
    return this.element.nativeElement.querySelector<HTMLElement>(selector);
  }

  private focusable(container: string): HTMLElement | null {
    const selector = 'input, textarea, [role=combobox], button, [tabindex]:not([tabindex="-1"])';
    return this.find(container)?.querySelector<HTMLElement>(selector) ?? null;
  }
}
