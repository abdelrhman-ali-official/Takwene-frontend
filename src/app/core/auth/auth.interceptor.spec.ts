/// <reference types="jasmine" />

import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { API_BASE_URL } from '../config/api.config';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		sessionStorage.clear();
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(withInterceptors([authInterceptor])),
				provideHttpClientTesting(),
				provideRouter([]),
				{ provide: API_BASE_URL, useValue: 'https://takwene.runasp.net' },
			],
		});
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
		sessionStorage.clear();
	});

	it('attaches the stored bearer token only to backend requests', () => {
		sessionStorage.setItem('takwene.accessToken', createJwt({ exp: Math.floor(Date.now() / 1000) + 3600 }));
		const token = TestBed.inject(AuthService).getAccessToken();
		const client = TestBed.inject(HttpClient);
		client.get('https://takwene.runasp.net/api/tracks').subscribe();
		client.get('https://example.com/data').subscribe();

		const backendRequest = httpTesting.expectOne('https://takwene.runasp.net/api/tracks');
		const externalRequest = httpTesting.expectOne('https://example.com/data');
		expect(backendRequest.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
		expect(externalRequest.request.headers.has('Authorization')).toBeFalse();
		backendRequest.flush({});
		externalRequest.flush({});
	});

	it('does not redirect for 403 responses', () => {
		const auth = TestBed.inject(AuthService);
		const router = TestBed.inject(Router);
		const logout = spyOn(auth, 'logout').and.callThrough();
		const navigate = spyOn(router, 'navigate').and.resolveTo(true);
		TestBed.inject(HttpClient).get('https://takwene.runasp.net/api/tracks').subscribe({ error: () => undefined });
		httpTesting.expectOne('https://takwene.runasp.net/api/tracks').flush({}, { status: 403, statusText: 'Forbidden' });

		expect(logout).not.toHaveBeenCalled();
		expect(navigate).not.toHaveBeenCalled();
	});

	it('does not attach a bearer token to public login requests', () => {
		sessionStorage.setItem('takwene.accessToken', createJwt({ exp: Math.floor(Date.now() / 1000) + 3600 }));
		TestBed.inject(AuthService).getAccessToken();
		TestBed.inject(HttpClient).post('https://takwene.runasp.net/api/Authentication/login', {}).subscribe();
		const request = httpTesting.expectOne('https://takwene.runasp.net/api/Authentication/login');

		expect(request.request.headers.has('Authorization')).toBeFalse();
		request.flush({});
	});

	it('clears the session and redirects after a protected API returns 401', () => {
		sessionStorage.setItem('takwene.accessToken', createJwt({ exp: Math.floor(Date.now() / 1000) + 3600 }));
		const auth = TestBed.inject(AuthService);
		auth.getAccessToken();
		const router = TestBed.inject(Router);
		const logout = spyOn(auth, 'logout').and.callThrough();
		const navigate = spyOn(router, 'navigate').and.resolveTo(true);

		TestBed.inject(HttpClient).get('https://takwene.runasp.net/api/tracks').subscribe({ error: () => undefined });
		httpTesting.expectOne('https://takwene.runasp.net/api/tracks').flush({}, { status: 401, statusText: 'Unauthorized' });

		expect(logout).toHaveBeenCalled();
		expect(sessionStorage.getItem('takwene.accessToken')).toBeNull();
		expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/' } });
	});
});

function createJwt(claims: Record<string, unknown>): string {
	const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
	return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.signature`;
}