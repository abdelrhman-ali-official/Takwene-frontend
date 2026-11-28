/// <reference types="jasmine" />

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { DspsService } from './dsps.service';

describe('DspsService', () => {
	let service: DspsService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
		service = TestBed.inject(DspsService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => httpTesting.verify());

	it('loads the real DSP catalog endpoint', () => {
		let catalog: unknown;
		service.getDsps().subscribe((dsps) => catalog = dsps);
		const request = httpTesting.expectOne('/api/dsps');

		expect(request.request.method).toBe('GET');
		request.flush([{ id: 2, name: 'Apple Music' }, { id: 1, name: 'Spotify' }]);
		expect(catalog).toEqual([{ id: 2, name: 'Apple Music' }, { id: 1, name: 'Spotify' }]);
	});
});