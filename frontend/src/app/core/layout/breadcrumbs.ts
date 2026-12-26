import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterLink } from '@angular/router';
import { PageData } from '@core/auth/page-data';
import { filter } from 'rxjs';

interface Crumb {
  readonly path: string;
  readonly label: string;
}

const START: Crumb = { path: '/', label: 'Start' };

/** "Start", then every route on the way to the page that has a `breadcrumb` in its data. */
@Component({
  imports: [RouterLink],
  selector: 'app-breadcrumbs',
  styleUrl: './breadcrumbs.css',
  template: `
    <nav aria-label="Ścieżka">
      <ol>
        @for (crumb of crumbs(); track crumb.path; let last = $last) {
          <li>
            @if (last) {
              <span aria-current="page">{{ crumb.label }}</span>
            } @else {
              <a [routerLink]="crumb.path">{{ crumb.label }}</a>
              <span class="pi pi-angle-right" aria-hidden="true"></span>
            }
          </li>
        }
      </ol>
    </nav>
  `,
})
export class Breadcrumbs {
  private readonly router = inject(Router);

  protected readonly crumbs = signal<readonly Crumb[]>([]);

  constructor() {
    this.update();
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.update());
  }

  private update(): void {
    this.crumbs.set(toCrumbs(this.router.routerState.snapshot.root));
  }
}

function toCrumbs(root: ActivatedRouteSnapshot): Crumb[] {
  const crumbs: Crumb[] = [];
  const segments: string[] = [];
  for (let route: ActivatedRouteSnapshot | null = root; route; route = route.firstChild) {
    segments.push(...route.url.map((segment) => segment.path));
    // Read from the route's own configuration, as children inherit the data of their parents.
    const label = (route.routeConfig?.data as Partial<PageData> | undefined)?.breadcrumb;
    if (label) {
      crumbs.push({ path: `/${segments.join('/')}`, label });
    }
  }
  return crumbs[0]?.path === START.path ? crumbs : [START, ...crumbs];
}
