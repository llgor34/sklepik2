import { Injectable } from '@angular/core';
import { MessageService } from 'primeng/api';

export interface MessageData {
  /** Shown as "Cofnij". */
  readonly undo?: () => void;
  /** Where the focus was when the message appeared; it goes back there from the message. */
  readonly returnTo: Element | null;
}

const SHORT_MS = 5_000;
// Long enough to reach "Cofnij", also with a screen reader.
const LONG_MS = 10_000;

/** Short messages after an action. Shown by `app-message-host`, on every page. */
@Injectable({ providedIn: 'root' })
export class Messages {
  readonly source = new MessageService();

  /** With `undo` in place of asking for confirmation beforehand. */
  success(text: string, undo?: () => void): void {
    const data: MessageData = { undo, returnTo: document.activeElement };
    this.source.add({ severity: 'success', summary: text, data, life: undo ? LONG_MS : SHORT_MS });
  }

  error(text: string): void {
    const data: MessageData = { returnTo: document.activeElement };
    this.source.add({ severity: 'error', summary: text, data, life: LONG_MS });
  }
}
