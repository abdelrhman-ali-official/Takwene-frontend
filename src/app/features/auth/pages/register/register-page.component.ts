import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { Gender } from '../../../../core/auth/auth.models';
import { AuthService, getAuthErrorMessage } from '../../../../core/auth/auth.service';
import { passwordValidators, phoneNumberValidator } from '../../../../core/auth/auth.validators';

@Component({
	selector: 'app-register-page',
	standalone: true,
	imports: [ReactiveFormsModule, RouterLink],
	templateUrl: './register-page.component.html',
	styleUrl: './register-page.component.scss',
})
export class RegisterPageComponent {
	private readonly formBuilder = inject(FormBuilder);
	private readonly auth = inject(AuthService);
	private readonly router = inject(Router);

	readonly submitting = signal(false);
	readonly showPassword = signal(false);
	readonly errorMessage = signal('');
	readonly form = this.formBuilder.nonNullable.group({
		firstName: ['', Validators.required],
		lastName: ['', Validators.required],
		email: ['', [Validators.required, Validators.email]],
		password: ['', passwordValidators],
		confirmPassword: ['', Validators.required],
		userName: ['', Validators.required],
		phoneNumber: ['', [Validators.required, phoneNumberValidator]],
		gender: [0 as Gender, Validators.required],
	});

	fieldInvalid(name: keyof typeof this.form.controls): boolean {
		const field = this.form.controls[name];
		return field.invalid && (field.dirty || field.touched);
	}

	passwordsMismatch(): boolean {
		const controls = this.form.controls;
		return controls.confirmPassword.value !== controls.password.value &&
			(controls.confirmPassword.dirty || controls.confirmPassword.touched);
	}

	setError(error: unknown): void {
		this.errorMessage.set(getAuthErrorMessage(error, 'register'));
	}

	togglePassword(): void {
		this.showPassword.update((visible) => !visible);
	}

	submit(): void {
		if (this.form.invalid || this.passwordsMismatch() || this.submitting()) {
			this.form.markAllAsTouched();
			return;
		}

		const { confirmPassword: _confirmation, ...request } = this.form.getRawValue();
		this.errorMessage.set('');
		this.submitting.set(true);
		this.auth.register(request).subscribe({
			next: (result) => {
				this.submitting.set(false);
				if (result.authenticated) {
					void this.router.navigate(['/']);
					return;
				}
				void this.router.navigate(['/login'], { state: { registrationSuccess: true } });
			},
			error: (error: unknown) => {
				this.setError(error);
				this.submitting.set(false);
			},
		});
	}
}