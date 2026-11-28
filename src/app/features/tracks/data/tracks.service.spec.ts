/// <reference types="jasmine" />

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { TracksService } from './tracks.service';

describe('TracksService', () => {
	let service: TracksService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
		service = TestBed.inject(TracksService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => httpTesting.verify());

	it('sends pagination parameters and omits unset filters', () => {
		service.getTracks({ pageIndex: 2, pageSize: 20 }).subscribe();
		const request = httpTesting.expectOne((entry) => entry.url === '/api/Tracks');

		expect(request.request.method).toBe('GET');
		expect(request.request.params.keys().sort()).toEqual(['pageIndex', 'pageSize']);
		expect(request.request.params.get('pageIndex')).toBe('2');
		expect(request.request.params.get('pageSize')).toBe('20');
		request.flush({ pageIndex: 2, pageSize: 20, totalCount: 0, items: [] });
	});

	it('sends artistId alone as a query parameter', () => {
		service.getTracks({ pageIndex: 1, pageSize: 10, artistId: 2 }).subscribe();
		const request = httpTesting.expectOne((entry) => entry.url === '/api/Tracks');

		expect(request.request.params.keys().sort()).toEqual(['artistId', 'pageIndex', 'pageSize']);
		expect(request.request.params.get('artistId')).toBe('2');
		request.flush({ pageIndex: 1, pageSize: 10, totalCount: 0, items: [] });
	});

	it('sends genre alone as a query parameter', () => {
		service.getTracks({ pageIndex: 1, pageSize: 10, genre: 'Indie Pop' }).subscribe();
		const request = httpTesting.expectOne((entry) => entry.url === '/api/Tracks');

		expect(request.request.params.keys().sort()).toEqual(['genre', 'pageIndex', 'pageSize']);
		expect(request.request.params.get('genre')).toBe('Indie Pop');
		request.flush({ pageIndex: 1, pageSize: 10, totalCount: 0, items: [] });
	});

	it('sends exact status names as a query parameter', () => {
		for (const status of ['Draft', 'Submitted', 'Distributed'] as const) {
			service.getTracks({ pageIndex: 1, pageSize: 10, status }).subscribe();
			const request = httpTesting.expectOne((entry) => entry.url === '/api/Tracks');
			expect(request.request.params.get('status')).toBe(status);
			request.flush({ pageIndex: 1, pageSize: 10, totalCount: 0, items: [] });
		}
	});

	it('combines all filters with server pagination', () => {
		service.getTracks({ pageIndex: 3, pageSize: 50, artistId: 7, genre: 'Alternative Rock', status: 'Submitted' }).subscribe();
		const request = httpTesting.expectOne((entry) => entry.url === '/api/Tracks');

		expect(request.request.params.keys().sort()).toEqual(['artistId', 'genre', 'pageIndex', 'pageSize', 'status']);
		expect(request.request.params.get('artistId')).toBe('7');
		expect(request.request.params.get('genre')).toBe('Alternative Rock');
		expect(request.request.params.get('status')).toBe('Submitted');
		expect(request.request.params.get('pageIndex')).toBe('3');
		expect(request.request.params.get('pageSize')).toBe('50');
		request.flush({ pageIndex: 3, pageSize: 50, totalCount: 0, items: [] });
	});
});