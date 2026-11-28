export type Gender = 0 | 1 | 2;

export interface RegisterRequest {
	firstName: string;
	lastName: string;
	email: string;
	password: string;
	userName: string;
	phoneNumber: string;
	gender: Gender;
}

export interface LoginRequest {
	email: string;
	password: string;
}

export interface AuthResponse {
	displayName: string;
	email: string;
	token: string;
}

export interface AuthUser {
	displayName: string;
	email: string;
}

export interface RegistrationResult {
	authenticated: boolean;
}

export interface ValidationProblemDetails {
	title?: string;
	status?: number;
	errors?: Record<string, string | string[]>;
}