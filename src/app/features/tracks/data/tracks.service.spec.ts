/// <reference types="jasmine" />

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { CreateTrackRequest } from './tracks.models';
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

	it('requests track details from the exact track ID route', () => {
		service.getTrackDetails(14).subscribe();
		const request = httpTesting.expectOne('/api/Tracks/14');

		expect(request.request.method).toBe('GET');
		request.flush({
			id: 14,
			title: 'Example Track',
			isrc: 'EXAMPLE00014',
			genre: 'Ambient',
			releaseDate: '2024-01-01',
			status: 'Distributed',
			artist: null,
			distributions: [],
		});
	});

	it('creates a track using the catalog endpoint and exact request body', () => {
		const body: CreateTrackRequest = {
			title: 'New Song',
			isrc: 'EGABC2600001',
			genre: 'Folk',
			releaseDate: '2026-03-14',
			artistId: 7,
		};
		service.createTrack(body).subscribe();
		const request = httpTesting.expectOne('/api/Tracks');

		expect(request.request.method).toBe('POST');
		expect(request.request.body).toEqual(body);
		request.flush({ id: 21 });
	});

	it('posts unique DSP IDs to the confirmed distribution route without depending on the response body', () => {
		let completed = false;
		let result: unknown = 'pending';
		service.distributeTrack(14, [3, 3, 4]).subscribe((response) => {
			completed = true;
			result = response;
		});
		const request = httpTesting.expectOne('/api/tracks/14/distribute');

		expect(request.request.method).toBe('POST');
		expect(request.request.body).toEqual({ dspIds: [3, 4] });
		request.flush({ unexpectedShape: 'accepted' });
		expect(completed).toBeTrue();
		expect(result).toBeUndefined();
	});

	it('patches an individual distribution status as a numeric enum value', () => {
		service.updateDistributionStatus(8, 2).subscribe();
		const request = httpTesting.expectOne('/api/distributions/8/status');

		expect(request.request.method).toBe('PATCH');
		expect(request.request.body).toEqual({ status: 2 });
		request.flush({ accepted: true });
	});

	it('patches the track status as a numeric enum value', () => {
		service.updateTrackStatus(14, 3).subscribe();
		const request = httpTesting.expectOne('/api/Tracks/14/status');

		expect(request.request.method).toBe('PATCH');
		expect(request.request.body).toEqual({ status: 3 });
		request.flush({});
	});

	it('puts only editable track information to the track route', () => {
		const body = {
			title: 'Revised title',
			isrc: 'EXAMPLE00014',
			genre: 'Ambient',
			releaseDate: '2003-09-21',
			artistId: 7,
		};
		service.updateTrack(14, body).subscribe();
		const request = httpTesting.expectOne('/api/Tracks/14');

		expect(request.request.method).toBe('PUT');
		expect(request.request.body).toEqual(body);
		request.flush({});
	});

	it('deletes a track by ID', () => {
		service.deleteTrack(14).subscribe();
		const request = httpTesting.expectOne('/api/Tracks/14');

		expect(request.request.method).toBe('DELETE');
		request.flush({});
	});
});