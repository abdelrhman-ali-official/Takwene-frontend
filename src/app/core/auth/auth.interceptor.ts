import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { AuthService } from './auth.service';

const PUBLIC_AUTH_PATHS = ['/api/Authentication/login', '/api/Authentication/register'];

export const authInterceptor: HttpInterceptorFn = (request, next) => {
	const apiBaseUrl = inject(API_BASE_URL).replace(/\/$/, '');
	const auth = inject(AuthService);
	const router = inject(Router);
	const apiOrigin = getApiOrigin(apiBaseUrl);
	const requestUrl = getRequestUrl(request.url);
	const isBackendRequest = apiOrigin !== null && requestUrl?.origin === apiOrigin;
	const isPublicAuthRequest = PUBLIC_AUTH_PATHS.some((path) => requestUrl?.pathname.endsWith(path));
	const token = isBackendRequest && !isPublicAuthRequest ? auth.getAccessToken() : null;
	const authenticatedRequest = token
		? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
		: request;

	return next(authenticatedRequest).pipe(
		catchError((error: unknown) => {
			if (
				error instanceof HttpErrorResponse &&
				error.status === 401 &&
				isBackendRequest &&
				!isPublicAuthRequest
			) {
				auth.logout();
				void router.navigate(['/login'], {
					queryParams: { returnUrl: router.url },
				});
			}
			return throwError(() => error);
		}),
	);
};

function getApiOrigin(apiBaseUrl: string): string | null {
	try {
		return new URL(apiBaseUrl, globalThis.location?.origin).origin;
	} catch {
		return null;
	}
}

function getRequestUrl(url: string): URL | null {
	try {
		return new URL(url, globalThis.location?.origin);
	} catch {
		return null;
	}
}