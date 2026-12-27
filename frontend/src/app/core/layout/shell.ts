import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ROLE_NAMES } from '@core/auth/auth-models';
import { Session } from '@core/auth/session';
import { OrderPanel } from '@features/orders/order-panel';
import { MessageHost } from '@shared/messages/message-host';
import { Drawer } from 'primeng/drawer';
import { filter } from 'rxjs';
import { Breadcrumbs } from './breadcrumbs';
import { MENU, MENU_GROUPS } from './menu';
import { readCollapsed, storeCollapsed } from './sidebar-preference';

// The bottom menu has room for this many entries; from the next one on they are under "Więcej".
const TABS = 4;

/** The frame around every page except login; the menus appear only for a logged-in user. */
@Component({
  imports: [
    Breadcrumbs,
    Drawer,
    MessageHost,
    OrderPanel,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  selector: 'app-shell',
  styleUrls: ['./shell.css', './shell-phone.css'],
  templateUrl: './shell.html',
})
export class Shell {
  private readonly session = inject(Session);
  private readonly entries = inject(MENU);

  protected readonly user = this.session.user;
  protected readonly roleName = computed(() => {
    const user = this.user();
    return user ? ROLE_NAMES[user.role] : '';
  });
  protected readonly menu = computed(() =>
    this.entries.filter((item) => !item.permission || this.session.hasPermission(item.permission)),
  );
  protected readonly groups = computed(() =>
    MENU_GROUPS.map((title) => ({
      title,
      items: this.menu().filter((item) => item.group === title),
    })).filter((group) => group.items.length > 0),
  );
  protected readonly tabs = computed(() => this.menu().slice(0, TABS));
  protected readonly more = computed(() => this.menu().slice(TABS));
  protected readonly moreOpen = signal(false);
  private readonly router = inject(Router);
  private readonly url = signal(this.router.url);
  /** The current page is one of those under "Więcej". */
  protected readonly inMore = computed(() =>
    this.more().some((item) => this.url().split('?')[0].startsWith(item.path)),
  );
  protected readonly collapsed = signal(readCollapsed());

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.url.set(event.urlAfterRedirects);
        this.moreOpen.set(false);
      });
  }

  protected toggleSidebar(): void {
    this.collapsed.update((collapsed) => !collapsed);
    storeCollapsed(this.collapsed());
  }

  protected signOut(): void {
    this.session.signOut();
  }
}
