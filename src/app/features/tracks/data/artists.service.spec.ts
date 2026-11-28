/// <reference types="jasmine" />

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ArtistsService } from './artists.service';

describe('ArtistsService', () => {
	let service: ArtistsService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
		service = TestBed.inject(ArtistsService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => httpTesting.verify());

	it('loads one artist from the get-by-ID endpoint', () => {
		service.getArtist(42).subscribe((artist) => {
			expect(artist).toEqual({ id: 42, name: 'Noura Vale', email: 'noura@example.test', country: 'Egypt' });
		});
		const request = httpTesting.expectOne('/api/Artists/42');

		expect(request.request.method).toBe('GET');
		request.flush({ id: 42, name: 'Noura Vale', email: 'noura@example.test', country: 'Egypt' });
	});
});
