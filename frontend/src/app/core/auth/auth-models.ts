export const ROLES = ['ADMIN', 'MANAGER', 'CASHIER', 'KITCHEN'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_NAMES: Record<Role, string> = {
  ADMIN: 'Administrator',
  MANAGER: 'Kierownik',
  CASHIER: 'Kasjer',
  KITCHEN: 'Kuchnia',
};

export const PERMISSIONS = [
  'STAFF_MANAGE',
  'CATALOG_MANAGE',
  'STOCK_MANAGE',
  'STATISTICS_VIEW',
  'REPORT_VIEW',
  'REPORT_REGENERATE',
  'SALE_CREATE',
  'CUSTOMER_MANAGE',
  'ORDER_VIEW',
  'ORDER_STATUS_CHANGE',
  'SALE_CORRECT',
  'SERVICE_MANAGE',
  'DISCOUNT_MANAGE',
  'BREAK_MANAGE',
  'SETTINGS_MANAGE',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export interface User {
  readonly username: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: Role;
  readonly permissions: readonly Permission[];
}

/** Body of a successful login or refresh (API contract 1.1). */
export interface AuthResponse {
  readonly accessToken: string;
  readonly expiresIn: number;
  readonly user: User;
}

export interface Credentials {
  readonly username: string;
  readonly password: string;
}

type Unchecked<T> = Partial<Record<keyof T, unknown>>;

export function isAuthResponse(body: unknown): body is AuthResponse {
  if (typeof body !== 'object' || body === null) {
    return false;
  }
  const candidate = body as Unchecked<AuthResponse>;
  return (
    typeof candidate.accessToken === 'string' &&
    candidate.accessToken !== '' &&
    typeof candidate.expiresIn === 'number' &&
    isUser(candidate.user)
  );
}

function isUser(value: unknown): value is User {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const user = value as Unchecked<User>;
  return (
    typeof user.username === 'string' &&
    typeof user.firstName === 'string' &&
    typeof user.lastName === 'string' &&
    ROLES.includes(user.role as Role) &&
    Array.isArray(user.permissions) &&
    user.permissions.every((permission) => typeof permission === 'string')
  );
}
