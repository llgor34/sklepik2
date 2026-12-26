import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ROLE_NAMES } from '@core/auth/auth-models';
import { Session } from '@core/auth/session';
import { Breadcrumbs } from './breadcrumbs';
import { MENU, MENU_GROUPS } from './menu';
import { readCollapsed, storeCollapsed } from './sidebar-preference';

/** The frame around every page except login; the menus appear only for a logged-in user. */
@Component({
  imports: [Breadcrumbs, RouterLink, RouterLinkActive, RouterOutlet],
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
  protected readonly collapsed = signal(readCollapsed());

  protected toggleSidebar(): void {
    this.collapsed.update((collapsed) => !collapsed);
    storeCollapsed(this.collapsed());
  }

  protected signOut(): void {
    this.session.signOut();
  }
}
