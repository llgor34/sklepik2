import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Session } from '@core/auth/session';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly session = inject(Session);

  constructor() {
    this.session.restore();
  }
}
