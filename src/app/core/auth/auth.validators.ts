import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

export const phoneNumberValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
	const value = control.value;
	if (typeof value !== 'string' || value.length === 0) {
		return null;
	}

	const normalizedValue = value.trim();
	const digitCount = normalizedValue.replace(/\D/g, '').length;
	const validCharacters = /^\+?[0-9\s().-]+$/.test(normalizedValue);

	return validCharacters && digitCount >= 7 && digitCount <= 15
		? null
		: { phoneNumber: true };
};

export const passwordValidators: ValidatorFn[] = [
	Validators.required,
	passwordRequirement('passwordMinLength', (value) => value.length >= 8),
	passwordRequirement('passwordUppercase', (value) => /[A-Z]/.test(value)),
	passwordRequirement('passwordNumber', (value) => /\d/.test(value)),
	passwordRequirement('passwordSpecialCharacter', (value) => /[^A-Za-z0-9\s]/.test(value)),
];

function passwordRequirement(errorKey: string, isSatisfied: (value: string) => boolean): ValidatorFn {
	return (control: AbstractControl): ValidationErrors | null => {
		const value = control.value;
		if (typeof value !== 'string' || value.length === 0 || isSatisfied(value)) {
			return null;
		}
		return { [errorKey]: true };
	};
}

