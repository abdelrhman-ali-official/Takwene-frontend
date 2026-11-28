import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, Injectable, signal } from '@angular/core';
import { Observable, map } from 'rxjs';

import { AuthResponse, AuthUser, LoginRequest, RegisterRequest, RegistrationResult } from './auth.models';

const TOKEN_STORAGE_KEY = 'takwene.accessToken';
const LOGIN_ENDPOINT = '/api/Authentication/login';
const REGISTER_ENDPOINT = '/api/Authentication/register';

interface AuthSession {
	accessToken: string;
	claims: Record<string, unknown>;
	user: AuthUser;
}

export class AuthContractError extends Error {
	constructor() {
		super('The authentication response did not contain a valid JWT.');
		this.name = 'AuthContractError';
	}
}

@Injectable({ providedIn: 'root' })
export class AuthService {
	private readonly session = signal<AuthSession | null>(this.restoreSession());
	readonly authenticated = computed(() => this.session() !== null);
	readonly currentUser = computed(() => this.session()?.user ?? null);

	constructor(private readonly http: HttpClient) {}

	register(request: RegisterRequest): Observable<RegistrationResult> {
		return this.http.post<AuthResponse>(REGISTER_ENDPOINT, request).pipe(
			map((response) => {
				this.storeResponse(response);
				return { authenticated: true };
			}),
		);
	}

	login(request: LoginRequest): Observable<void> {
		return this.http.post<AuthResponse>(LOGIN_ENDPOINT, request).pipe(
			map((response) => {
				this.storeResponse(response);
			}),
		);
	}

	getAccessToken(): string | null {
		const currentSession = this.session();
		if (!currentSession) {
			return null;
		}

		if (isExpired(currentSession.claims)) {
			this.clearSession();
			return null;
		}

		return currentSession.accessToken;
	}

	isAuthenticated(): boolean {
		return this.getAccessToken() !== null;
	}

	logout(): void {
		this.clearSession();
	}

	private restoreSession(): AuthSession | null {
		const token = readStoredToken();
		if (!token) {
			return null;
		}

		const claims = decodeJwtClaims(token);
		if (!claims || isExpired(claims)) {
			removeStoredToken();
			return null;
		}

		return { accessToken: token, claims, user: userFromClaims(claims) };
	}

	private storeResponse(response: AuthResponse): void {
		if (
			!isRecord(response) ||
			typeof response['displayName'] !== 'string' ||
			typeof response['email'] !== 'string' ||
			typeof response['token'] !== 'string'
		) {
			throw new AuthContractError();
		}

		const token = response['token'];
		const claims = decodeJwtClaims(token);
		if (!claims || isExpired(claims)) {
			throw new AuthContractError();
		}

		try {
			globalThis.sessionStorage?.setItem(TOKEN_STORAGE_KEY, token);
		} catch {
			throw new Error('Session storage is unavailable.');
		}
		this.session.set({
			accessToken: token,
			claims,
			user: { displayName: response['displayName'], email: response['email'] },
		});
	}

	private clearSession(): void {
		removeStoredToken();
		this.session.set(null);
	}
}

export function getAuthErrorMessage(
	error: unknown,
	context: 'login' | 'register' | 'request' = 'request',
): string {
	if (error instanceof AuthContractError) {
		return 'The server response could not be verified. Please try again or contact support.';
	}

	if (!(error instanceof HttpErrorResponse)) {
		return 'Something went wrong. Please try again.';
	}

	if (error.status === 0) {
		return 'Unable to reach Takwene. Check your connection and try again.';
	}

	if (error.status === 401) {
		return context === 'login' ? 'The email or password is incorrect.' : 'Your session is no longer valid. Please sign in again.';
	}

	if (error.status === 403) {
		return 'Access denied. Your account does not have permission for this action.';
	}

	if (error.status === 409) {
		return getProblemMessages(error.error) ?? 'An account with these details already exists.';
	}

	if (error.status >= 500) {
		return 'Takwene is temporarily unavailable. Please try again later.';
	}

	if (error.status === 400) {
		return getProblemMessages(error.error) ?? 'Please review the information and try again.';
	}

	return 'The request could not be completed. Please try again.';
}

function getProblemMessages(value: unknown): string | null {
	if (!isRecord(value)) {
		return null;
	}

	const errors = value['errors'] ?? value['Errors'];
	if (isRecord(errors)) {
		const messages = Object.values(errors).flatMap((entry) =>
			Array.isArray(entry) ? entry : [entry],
		);
		const readableMessages = messages.filter(
			(message): message is string => typeof message === 'string' && message.length > 0,
		);
		if (readableMessages.length > 0) {
			return [...new Set(readableMessages)].join(' ');
		}
	}

	const title = value['title'];
	if (typeof title === 'string' && title.length > 0) {
		return title;
	}

	const errorMessage = value['ErrorMessage'];
	return typeof errorMessage === 'string' && errorMessage.length > 0 ? errorMessage : null;
}

function decodeJwtClaims(token: string): Record<string, unknown> | null {
	const segments = token.split('.');
	if (segments.length !== 3 || !segments[0] || !segments[1] || !segments[2]) {
		return null;
	}

	try {
		const base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
		const bytes = Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), (character) =>
			character.charCodeAt(0),
		);
		const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
		return isRecord(claims) ? claims : null;
	} catch {
		return null;
	}
}

function isExpired(claims: Record<string, unknown>): boolean {
	const expiration = claims['exp'];
	return typeof expiration === 'number' && expiration * 1000 <= Date.now();
}

function readStoredToken(): string | null {
	try {
		return globalThis.sessionStorage?.getItem(TOKEN_STORAGE_KEY) ?? null;
	} catch {
		return null;
	}
}

function removeStoredToken(): void {
	try {
		globalThis.sessionStorage?.removeItem(TOKEN_STORAGE_KEY);
	} catch {
		return;
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function userFromClaims(claims: Record<string, unknown>): AuthUser {
	const displayName = claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'];
	const email = claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'];
	return {
		displayName: typeof displayName === 'string' ? displayName : 'Takwene member',
		email: typeof email === 'string' ? email : '',
	};
}