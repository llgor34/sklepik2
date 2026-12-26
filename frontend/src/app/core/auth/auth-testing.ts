import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthResponse, Permission, Role, User } from './auth-models';

// Invented test data only.
/** New on every run, so that no password is written down. */
export const typedPassword: string = crypto.randomUUID();

export function userNamed(
  username: string,
  role: Role = 'CASHIER',
  permissions: Permission[] = ['SALE_CREATE', 'ORDER_VIEW'],
): User {
  return { username, firstName: 'Anna', lastName: 'Nowak', role, permissions };
}

export function answer(jwt: string, user = userNamed('anna.nowak')): AuthResponse {
  return { accessToken: jwt, expiresIn: 900, user };
}

export function problem(status: number, code: string) {
  return { title: code, status, code, detail: `${code}.`, instance: '/x' };
}

export function fail(request: TestRequest, status: number, code: string, headers = {}): void {
  request.flush(problem(status, code), { status, statusText: code, headers });
}

/** Lets promises, effects and broadcast messages between tabs run. */
export function settle(milliseconds = 5): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function nextRequest(url: string): Promise<TestRequest> {
  await settle();
  return TestBed.inject(HttpTestingController).expectOne(url);
}
