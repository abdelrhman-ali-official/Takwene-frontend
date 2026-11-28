/// <reference types="jasmine" />

import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, DefaultUrlSerializer, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';

import { authGuard, guestGuard } from '../guards/auth.guard';
import { AuthService } from './auth.service';

describe('Auth guards', () => {
	beforeEach(() => {
		sessionStorage.clear();
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideRouter([])],
		});
	});

	afterEach(() => sessionStorage.clear());

	it('redirects protected routes to login and retains the requested URL', () => {
		const result = TestBed.runInInjectionContext(() =>
			authGuard({} as ActivatedRouteSnapshot, { url: '/artists?sort=name' } as RouterStateSnapshot),
		);
		const tree = new DefaultUrlSerializer().serialize(result as UrlTree);

		expect(tree).toBe('/login?returnUrl=%2Fartists%3Fsort%3Dname');
	});

	it('allows a valid stored session through protected routes', () => {
		sessionStorage.setItem('takwene.accessToken', createJwt({ exp: Math.floor(Date.now() / 1000) + 3600 }));
		TestBed.resetTestingModule();
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])] });

		expect(TestBed.runInInjectionContext(() => authGuard({} as ActivatedRouteSnapshot, { url: '/' } as RouterStateSnapshot))).toBeTrue();
	});

	it('redirects authenticated users away from login and registration pages', () => {
		sessionStorage.setItem('takwene.accessToken', createJwt({}));
		TestBed.resetTestingModule();
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])] });
		const result = TestBed.runInInjectionContext(() => guestGuard({} as ActivatedRouteSnapshot, { url: '/login' } as RouterStateSnapshot));

		expect(new DefaultUrlSerializer().serialize(result as UrlTree)).toBe('/');
	});
});

function createJwt(claims: Record<string, unknown>): string {
	const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
	return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.signature`;
}