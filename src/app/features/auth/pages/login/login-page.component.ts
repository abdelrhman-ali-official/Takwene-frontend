import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService, getAuthErrorMessage } from '../../../../core/auth/auth.service';

@Component({
	selector: 'app-login-page',
	standalone: true,
	imports: [ReactiveFormsModule, RouterLink],
	templateUrl: './login-page.component.html',
	styleUrl: './login-page.component.scss',
})
export class LoginPageComponent implements OnInit {
	private readonly formBuilder = inject(FormBuilder);
	private readonly auth = inject(AuthService);
	private readonly router = inject(Router);
	private readonly route = inject(ActivatedRoute);

	readonly submitting = signal(false);
	readonly showPassword = signal(false);
	readonly errorMessage = signal('');
	readonly registrationMessage = signal('');
	readonly form = this.formBuilder.nonNullable.group({
		email: ['', [Validators.required, Validators.email]],
		password: ['', Validators.required],
	});

	private returnUrl = '/';

	ngOnInit(): void {
		this.returnUrl = getSafeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
		this.registrationMessage.set(
			history.state['registrationSuccess'] === true
				? 'Your account was created. Sign in to continue.'
				: '',
		);
	}

	fieldInvalid(name: 'email' | 'password'): boolean {
		const field = this.form.controls[name];
		return field.invalid && (field.dirty || field.touched);
	}

	setError(error: unknown): void {
		this.errorMessage.set(getAuthErrorMessage(error, 'login'));
	}

	togglePassword(): void {
		this.showPassword.update((visible) => !visible);
	}

	submit(): void {
		if (this.form.invalid || this.submitting()) {
			this.form.markAllAsTouched();
			return;
		}

		this.errorMessage.set('');
		this.registrationMessage.set('');
		this.submitting.set(true);
		this.auth.login(this.form.getRawValue()).subscribe({
			next: () => {
				this.submitting.set(false);
				void this.router.navigateByUrl(this.returnUrl);
			},
			error: (error: unknown) => {
				this.setError(error);
				this.submitting.set(false);
			},
		});
	}
}

function getSafeReturnUrl(value: string | null): string {
	return value?.startsWith('/') && !value.startsWith('//') && value !== '/login' && value !== '/register'
		? value
		: '/';
}