import { Component, inject } from '@angular/core';
import { MessageService, ToastMessageOptions } from 'primeng/api';
import { Toast } from 'primeng/toast';
import { MessageData, Messages } from './messages';

/** The one place where messages appear; it stands in the application's root component. */
@Component({
  imports: [Toast],
  selector: 'app-message-host',
  providers: [{ provide: MessageService, useFactory: () => inject(Messages).source }],
  styleUrl: './message-host.css',
  template: `
    <p-toast position="bottom-center" styleClass="messages">
      <ng-template #headless let-message let-close="closeFn">
        <div class="message" [class.failed]="message.severity === 'error'">
          <span
            [class]="message.severity === 'error' ? 'pi pi-times-circle' : 'pi pi-check-circle'"
            aria-hidden="true"
          ></span>
          <span class="text">{{ message.summary }}</span>
          @if (message.data?.undo) {
            <button
              type="button"
              class="undo"
              (click)="undo(message); leave(message); close($event)"
            >
              Cofnij
            </button>
          }
          <button
            type="button"
            class="close"
            aria-label="Zamknij"
            (click)="leave(message); close($event)"
          >
            <span class="pi pi-times" aria-hidden="true"></span>
          </button>
        </div>
      </ng-template>
    </p-toast>
  `,
})
export class MessageHost {
  protected undo(message: ToastMessageOptions): void {
    (message.data as MessageData).undo?.();
  }

  // The pressed button is about to disappear with its message.
  protected leave(message: ToastMessageOptions): void {
    const from = (message.data as MessageData).returnTo as HTMLElement | null;
    const kept = from?.isConnected && from !== document.body;
    (kept ? from : document.querySelector<HTMLElement>('main'))?.focus();
  }
}
