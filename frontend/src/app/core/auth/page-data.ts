import { Permission } from './auth-models';

/** Route data of a page shown inside the application frame. */
export interface PageData {
  readonly breadcrumb: string;
  /** Without it, every logged-in user may open the page. */
  readonly permission?: Permission;
}
