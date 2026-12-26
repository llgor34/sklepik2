import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { toAppError } from '@core/errors/to-app-error';
import { DateTimePipe } from '@shared/date-time/date-time-pipe';
import { ButtonDirective } from 'primeng/button';
import { HelloApi, HelloResponse } from './hello-api';

type ViewState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | { readonly status: 'success'; readonly hello: HelloResponse };

@Component({
  imports: [ButtonDirective, DateTimePipe],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {
  private readonly helloApi = inject(HelloApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<ViewState>({ status: 'loading' });

  constructor() {
    this.load();
  }

  protected retry(content: HTMLElement): void {
    content.focus();
    this.load();
  }

  private load(): void {
    this.state.set({ status: 'loading' });
    this.helloApi
      .getHello()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (hello) => this.state.set({ status: 'success', hello }),
        error: (error: unknown) =>
          this.state.set({ status: 'error', message: toAppError(error).message }),
      });
  }
}
