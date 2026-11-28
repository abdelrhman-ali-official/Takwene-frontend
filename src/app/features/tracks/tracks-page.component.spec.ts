/// <reference types="jasmine" />

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';

import { Artist, PaginatedResponse, Track } from './data/tracks.models';
import { ArtistsService } from './data/artists.service';
import { TracksService } from './data/tracks.service';
import { TracksPageComponent } from './tracks-page.component';

describe('TracksPageComponent', () => {
	let fixture: ComponentFixture<TracksPageComponent>;
	let tracksService: jasmine.SpyObj<TracksService>;
	let artistsService: jasmine.SpyObj<ArtistsService>;

	beforeEach(async () => {
		tracksService = jasmine.createSpyObj<TracksService>('TracksService', ['getTracks', 'createTrack']);
		artistsService = jasmine.createSpyObj<ArtistsService>('ArtistsService', ['getArtists']);
		tracksService.getTracks.and.callFake((query) => of(page([sampleTrack()], query.pageIndex, query.pageSize, 11)));
		tracksService.createTrack.and.returnValue(of(void 0));
		artistsService.getArtists.and.returnValue(of(sampleArtists()));

		await TestBed.configureTestingModule({
			imports: [TracksPageComponent],
			providers: [
				provideRouter([]),
				{ provide: TracksService, useValue: tracksService },
				{ provide: ArtistsService, useValue: artistsService },
			],
		}).compileComponents();

		fixture = TestBed.createComponent(TracksPageComponent);
		fixture.detectChanges();
	});

	it('loads tracks and artists, maps artist IDs to names, and displays server count', () => {
		expect(tracksService.getTracks).toHaveBeenCalledWith({ pageIndex: 1, pageSize: 10 });
		expect(artistsService.getArtists).toHaveBeenCalled();
		expect(fixture.nativeElement.textContent).toContain('Noura Vale');
		expect(fixture.nativeElement.textContent).toContain('11');
	});

	it('shows an explicit fallback when the artist ID has no match', () => {
		fixture.componentInstance.artists.set([]);
		expect(fixture.componentInstance.artistName(404)).toBe('Unknown artist');
	});

	it('applies each selected filter and resets the page to one', () => {
		fixture.componentInstance.pageIndex.set(2);
		fixture.componentInstance.filtersForm.controls.artistId.setValue('2');
		fixture.componentInstance.applyFilters();
		expect(tracksService.getTracks).toHaveBeenCalledWith({ pageIndex: 1, pageSize: 10, artistId: 2 });

		fixture.componentInstance.filtersForm.controls.artistId.setValue('');
		fixture.componentInstance.filtersForm.controls.genre.setValue('Folk');
		fixture.componentInstance.applyFilters();
		expect(tracksService.getTracks).toHaveBeenCalledWith({ pageIndex: 1, pageSize: 10, genre: 'Folk' });

		fixture.componentInstance.filtersForm.controls.genre.setValue('');
		fixture.componentInstance.filtersForm.controls.status.setValue('Draft');
		fixture.componentInstance.applyFilters();
		expect(tracksService.getTracks).toHaveBeenCalledWith({ pageIndex: 1, pageSize: 10, status: 'Draft' });
	});

	it('applies combined filters and clear resets them while retaining page size', () => {
		fixture.componentInstance.pageSize.set(20);
		fixture.componentInstance.filtersForm.setValue({ artistId: '2', genre: 'Folk', status: 'Draft' });
		fixture.componentInstance.applyFilters();
		expect(tracksService.getTracks).toHaveBeenCalledWith({ pageIndex: 1, pageSize: 20, artistId: 2, genre: 'Folk', status: 'Draft' });

		fixture.componentInstance.clearFilters();
		expect(fixture.componentInstance.filtersForm.getRawValue()).toEqual({ artistId: '', genre: '', status: '' });
		expect(tracksService.getTracks).toHaveBeenCalledWith({ pageIndex: 1, pageSize: 20 });
	});

	it('clears filter selections that have not yet been applied', () => {
		fixture.componentInstance.filtersForm.controls.genre.setValue('Folk');
		fixture.componentInstance.filtersForm.controls.genre.markAsDirty();
		fixture.detectChanges();
		const clearButton = fixture.nativeElement.querySelector('.clear-button') as HTMLButtonElement;
		expect(clearButton.disabled).toBeFalse();

		fixture.componentInstance.clearFilters();
		expect(fixture.componentInstance.filtersForm.getRawValue().genre).toBe('');
	});

	it('preserves filters when navigating server-side pages', () => {
		fixture.componentInstance.filtersForm.setValue({ artistId: '2', genre: '', status: 'Submitted' });
		fixture.componentInstance.applyFilters();
		tracksService.getTracks.and.returnValue(of(page([sampleTrack()], 2, 10, 25)));
		fixture.componentInstance.changePage(2);

		expect(tracksService.getTracks).toHaveBeenCalledWith({ pageIndex: 2, pageSize: 10, artistId: 2, status: 'Submitted' });
		expect(fixture.componentInstance.totalPages()).toBe(3);
		expect(fixture.componentInstance.pageIndex()).toBe(2);
	});

	it('keeps the loading state until the tracks request resolves', () => {
		const response = new Subject<PaginatedResponse<Track>>();
		tracksService.getTracks.and.returnValue(response);
		fixture.componentInstance.retryTracks();
		fixture.detectChanges();

		expect(fixture.componentInstance.loading()).toBeTrue();
		expect(fixture.nativeElement.querySelector('.loading-panel')).toBeTruthy();
		response.next(page([], 1, 10, 0));
		response.complete();
		fixture.detectChanges();
		expect(fixture.componentInstance.loading()).toBeFalse();
		expect(fixture.nativeElement.textContent).toContain('Your catalog is empty');
	});

	it('shows a no-results state for an empty filtered response', () => {
		fixture.componentInstance.filtersForm.controls.genre.setValue('Ambient');
		tracksService.getTracks.and.returnValue(of(page([], 1, 10, 0)));
		fixture.componentInstance.applyFilters();
		fixture.detectChanges();

		expect(fixture.nativeElement.textContent).toContain('No tracks match these filters');
	});

	it('shows a retryable error when the tracks request fails', () => {
		tracksService.getTracks.and.returnValue(throwError(() => new Error('offline')));
		fixture.componentInstance.retryTracks();
		fixture.detectChanges();

		expect(fixture.nativeElement.textContent).toContain('Tracks are unavailable');
		expect(fixture.nativeElement.querySelector('.error-state button')).toBeTruthy();
	});

	it('reports artist loading failures without blocking track results', () => {
		artistsService.getArtists.and.returnValue(throwError(() => new Error('offline')));
		fixture.componentInstance.loadArtists();
		fixture.detectChanges();

		expect(fixture.componentInstance.artistsError()).toBe('Artist filters could not be loaded.');
		expect(fixture.componentInstance.tracks().length).toBe(1);
		expect(fixture.nativeElement.textContent).toContain('Artist filters could not be loaded.');
	});

	it('opens Add Track dialog and posts the required catalog fields', () => {
		const component = fixture.componentInstance;
		component.openAddDialog();
		fixture.detectChanges();
		expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeTruthy();
		expect(fixture.nativeElement.querySelector('#add-track-title')).toBeTruthy();

		component.addForm.setValue({
			title: '  New Song  ',
			isrc: '  EGABC2600001  ',
			genre: 'Folk',
			releaseDate: '2026-03-14',
			artistId: '1',
		});
		component.submitAddTrack();

		expect(tracksService.createTrack).toHaveBeenCalledOnceWith({
			title: 'New Song',
			isrc: 'EGABC2600001',
			genre: 'Folk',
			releaseDate: '2026-03-14',
			artistId: 1,
		});
		expect(component.addDialogOpen()).toBeFalse();
		expect(component.addSuccess()).toContain('successfully');
	});

	it('filters Add Track artist choices by a case-insensitive name search', () => {
		const component = fixture.componentInstance;
		component.artists.set([
			{ id: 1, name: 'Noura Vale', email: 'noura@example.test', country: 'Egypt' },
			{ id: 2, name: 'Mina Sol', email: 'mina@example.test', country: 'Egypt' },
		]);
		component.setAddArtistSearch({ target: { value: 'MINA' } } as unknown as Event);

		expect(component.filteredAddArtists().map((artist) => artist.id)).toEqual([2]);
	});

	it('does not submit an ISRC unless it is exactly 12 characters', () => {
		const component = fixture.componentInstance;
		component.openAddDialog();
		component.addForm.setValue({
			title: 'New Song',
			isrc: 'EGABC260001',
			genre: 'Folk',
			releaseDate: '2026-03-14',
			artistId: '1',
		});
		component.submitAddTrack();
		fixture.detectChanges();

		expect(tracksService.createTrack).not.toHaveBeenCalled();
		expect(component.addForm.controls.isrc.hasError('pattern')).toBeTrue();
		expect(fixture.nativeElement.textContent).toContain('Use 2 English letters, 3 letters or numbers, then 7 numbers.');
	});

	it('enforces the exact ISRC character positions', () => {
		const component = fixture.componentInstance;
		component.openAddDialog();
		for (const isrc of ['12ABC1234567', 'EGABC123456A', 'EG-BC1234567']) {
			component.addForm.setValue({
				title: 'New Song',
				isrc,
				genre: 'Folk',
				releaseDate: '2026-03-14',
				artistId: '1',
			});
			component.submitAddTrack();
			expect(component.addForm.controls.isrc.hasError('pattern')).toBeTrue();
		}
		expect(tracksService.createTrack).not.toHaveBeenCalled();
		component.addForm.controls.isrc.setValue('EGAB11234567');
		expect(component.addForm.controls.isrc.valid).toBeTrue();
	});

	it('keeps Add Track validation errors actionable and does not submit whitespace-only text', () => {
		const component = fixture.componentInstance;
		component.openAddDialog();
		component.addForm.setValue({
			title: '   ',
			isrc: 'EGABC2600001',
			genre: 'Folk',
			releaseDate: '2026-03-14',
			artistId: '1',
		});
		component.submitAddTrack();
		fixture.detectChanges();

		expect(tracksService.createTrack).not.toHaveBeenCalled();
		expect(component.addSubmitting()).toBeFalse();
		expect(fixture.nativeElement.textContent).toContain('Enter a track title.');
	});
});

function page(items: Track[], pageIndex: number, pageSize: number, totalCount: number): PaginatedResponse<Track> {
	return { pageIndex, pageSize, totalCount, items };
}

function sampleTrack(): Track {
	return {
		id: 1,
		title: 'Cairo After Rain',
		isrc: 'EGNVA2400001',
		genre: 'Indie Pop',
		releaseDate: '2024-02-09',
		artistId: 1,
		status: 'Distributed',
	};
}

function sampleArtists(): Artist[] {
	return [{ id: 1, name: 'Noura Vale', email: 'noura.vale@example.test', country: 'Egypt' }];
}