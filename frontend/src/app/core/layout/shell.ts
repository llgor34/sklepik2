import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { ROLE_NAMES } from '@core/auth/auth-models';
import { Session } from '@core/auth/session';
import { filter } from 'rxjs';
import { Breadcrumbs } from './breadcrumbs';
import { MENU } from './menu';
import { readCollapsed, storeCollapsed } from './sidebar-preference';

/** The frame around every page except login; the menus appear only for a logged-in user. */
@Component({
  imports: [Breadcrumbs, RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-shell',
  styleUrls: ['./shell.css', './shell-phone.css'],
  templateUrl: './shell.html',
  host: { '(document:keydown.escape)': 'closeMore()' },
})
export class Shell {
  private readonly session = inject(Session);
  private readonly moreButton = viewChild<ElementRef<HTMLButtonElement>>('more');
  private readonly entries = inject(MENU);

  protected readonly user = this.session.user;
  protected readonly roleName = computed(() => {
    const user = this.user();
    return user ? ROLE_NAMES[user.role] : '';
  });
  protected readonly menu = computed(() =>
    this.entries.filter((item) => !item.permission || this.session.hasPermission(item.permission)),
  );
  protected readonly collapsed = signal(readCollapsed());
  protected readonly moreOpen = signal(false);

  constructor() {
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.moreOpen.set(false));
  }

  protected toggleSidebar(): void {
    this.collapsed.update((collapsed) => !collapsed);
    storeCollapsed(this.collapsed());
  }

  protected closeMore(): void {
    if (this.moreOpen()) {
      this.moreOpen.set(false);
      this.moreButton()?.nativeElement.focus();
    }
  }

  protected signOut(): void {
    this.session.signOut();
  }
}
