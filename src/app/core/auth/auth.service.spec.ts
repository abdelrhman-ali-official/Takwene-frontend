/// <reference types="jasmine" />

import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { AuthContractError, AuthService, getAuthErrorMessage } from './auth.service';

describe('AuthService', () => {
	let service: AuthService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		sessionStorage.clear();
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()],
		});
		service = TestBed.inject(AuthService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
		sessionStorage.clear();
	});

	it('sends registration fields with a numeric gender', async () => {
		const result = firstValueFrom(service.register({
			firstName: 'Alex',
			lastName: 'Rivera',
			email: 'alex@example.com',
			password: 'not-stored',
			userName: 'alex-r',
			phoneNumber: '+12025550123',
			gender: 2,
		}));
		const request = httpTesting.expectOne('/api/Authentication/register');

		expect(request.request.method).toBe('POST');
		expect(request.request.body).toEqual({
			firstName: 'Alex',
			lastName: 'Rivera',
			email: 'alex@example.com',
			password: 'not-stored',
			userName: 'alex-r',
			phoneNumber: '+12025550123',
			gender: 2,
		});
		request.flush(createAuthResponse());
		expect((await result).authenticated).toBeTrue();
		expect(service.currentUser()).toEqual({ displayName: 'Alex Rivera', email: 'alex@example.com' });
		expect(sessionStorage.getItem('takwene.accessToken')).toBeTruthy();
	});

	it('uses the confirmed login response contract and exposes the user profile', async () => {
		const response = createAuthResponse();
		const result = firstValueFrom(service.login({ email: 'alex@example.com', password: 'not-stored' }));
		const request = httpTesting.expectOne('/api/Authentication/login');
		expect(request.request.body).toEqual({ email: 'alex@example.com', password: 'not-stored' });
		request.flush(response);

		await result;
		expect(service.isAuthenticated()).toBeTrue();
		expect(service.getAccessToken()).toBe(response.token);
		expect(service.currentUser()).toEqual({ displayName: response.displayName, email: response.email });
		expect(sessionStorage.getItem('takwene.accessToken')).toBe(response.token);
	});

	it('fails closed when a successful login response has no JWT', async () => {
		const result = firstValueFrom(service.login({ email: 'alex@example.com', password: 'not-stored' }));
		httpTesting.expectOne('/api/Authentication/login').flush({ message: 'Success' });

		await expectAsync(result).toBeRejectedWithError(AuthContractError);
		expect(service.isAuthenticated()).toBeFalse();
	});

	it('fails closed when response fields do not match the confirmed contract', async () => {
		const result = firstValueFrom(service.login({ email: 'alex@example.com', password: 'not-stored' }));
		httpTesting.expectOne('/api/Authentication/login').flush({ accessToken: createJwt({}) });

		await expectAsync(result).toBeRejectedWithError(AuthContractError);
		expect(service.isAuthenticated()).toBeFalse();
	});

	it('clears expired tokens from restored sessions', () => {
		const token = createJwt({ exp: Math.floor(Date.now() / 1000) - 10 });
		sessionStorage.setItem('takwene.accessToken', token);
		TestBed.resetTestingModule();
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
		const restoredService = TestBed.inject(AuthService);

		expect(restoredService.isAuthenticated()).toBeFalse();
		expect(sessionStorage.getItem('takwene.accessToken')).toBeNull();
	});

	it('restores display name and email from the JWT claims after refresh', () => {
		const token = createJwt({
			exp: Math.floor(Date.now() / 1000) + 3600,
			'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name': 'Alex Rivera',
			'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress': 'alex@example.com',
		});
		sessionStorage.setItem('takwene.accessToken', token);
		TestBed.resetTestingModule();
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
		const restoredService = TestBed.inject(AuthService);

		expect(restoredService.currentUser()).toEqual({ displayName: 'Alex Rivera', email: 'alex@example.com' });
	});

	it('clears stored session data on logout', async () => {
		const token = createJwt({});
		const result = firstValueFrom(service.login({ email: 'alex@example.com', password: 'not-stored' }));
		httpTesting.expectOne('/api/Authentication/login').flush({ displayName: 'Alex Rivera', email: 'alex@example.com', token });
		await result;

		service.logout();

		expect(service.isAuthenticated()).toBeFalse();
		expect(sessionStorage.getItem('takwene.accessToken')).toBeNull();
	});

	it('maps the backend validation problem and error wrapper messages safely', () => {
		expect(getAuthErrorMessage(new HttpErrorResponse({
			status: 400,
			error: { errors: { Email: ['The Email field is not valid.'], FirstName: ['First name is required.'] } },
		}), 'register')).toBe('The Email field is not valid. First name is required.');
		expect(getAuthErrorMessage(new HttpErrorResponse({
			status: 409,
			error: { StatusCode: 409, ErrorMessage: 'Username already exists.', Errors: null },
		}), 'register')).toBe('Username already exists.');
		expect(getAuthErrorMessage(new HttpErrorResponse({ status: 500, error: { ErrorMessage: 'Internal details' } }))).toBe(
			'Takwene is temporarily unavailable. Please try again later.',
		);
	});
});

function createJwt(claims: Record<string, unknown>): string {
	const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
	return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.signature`;
}

function createAuthResponse(): { displayName: string; email: string; token: string } {
	return {
		displayName: 'Alex Rivera',
		email: 'alex@example.com',
		token: createJwt({
			exp: Math.floor(Date.now() / 1000) + 3600,
			'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name': 'Alex Rivera',
			'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress': 'alex@example.com',
		}),
	};
}