/// <reference types="jasmine" />

import { FormControl } from '@angular/forms';

import { passwordValidators, phoneNumberValidator } from './auth.validators';

describe('registration validators', () => {
	it('accepts phone numbers using common international formatting', () => {
		const control = new FormControl('+1 (202) 555-0123');

		expect(phoneNumberValidator(control)).toBeNull();
	});

	it('rejects malformed or out-of-range phone numbers', () => {
		for (const value of ['12345', '1234567890123456', '123-ABC-7890', '++12025550123']) {
			expect(phoneNumberValidator(new FormControl(value))).toEqual({ phoneNumber: true });
		}
	});

	it('accepts a password meeting all required complexity rules', () => {
		const control = new FormControl('Takwene1!');

		expect(passwordValidators.every((validator) => validator(control) === null)).toBeTrue();
	});

	it('reports each unmet password requirement separately', () => {
		const control = new FormControl('short');
		const errors = Object.assign({}, ...passwordValidators.map((validator) => validator(control)));

		expect(errors['passwordMinLength']).toBeTrue();
		expect(errors['passwordUppercase']).toBeTrue();
		expect(errors['passwordNumber']).toBeTrue();
		expect(errors['passwordSpecialCharacter']).toBeTrue();
	});
});