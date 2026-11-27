import { InjectionToken, inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';

export const AUTHORIZATION_CHECK = new InjectionToken<CanActivateFn>('AUTHORIZATION_CHECK');

export const authGuard: CanActivateFn = (route, state) =>
  inject(AUTHORIZATION_CHECK)(route, state);