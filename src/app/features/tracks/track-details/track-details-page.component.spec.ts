/// <reference types="jasmine" />

import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';

import { DspsService } from '../data/dsps.service';
import { ArtistsService } from '../data/artists.service';
import { Dsp, TrackDetails } from '../data/tracks.models';
import { TracksService } from '../data/tracks.service';
import { TrackDetailsPageComponent } from './track-details-page.component';

describe('TrackDetailsPageComponent', () => {
	let fixture: ComponentFixture<TrackDetailsPageComponent>;
	let tracksService: jasmine.SpyObj<TracksService>;
	let dspsService: jasmine.SpyObj<DspsService>;
	let artistsService: jasmine.SpyObj<ArtistsService>;
	let routeParams: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

	beforeEach(async () => {
		tracksService = jasmine.createSpyObj<TracksService>('TracksService', [
			'getTrackDetails',
			'distributeTrack',
			'updateDistributionStatus',
			'updateTrackStatus',
			'updateTrack',
			'deleteTrack',
		]);
		dspsService = jasmine.createSpyObj<DspsService>('DspsService', ['getDsps']);
		artistsService = jasmine.createSpyObj<ArtistsService>('ArtistsService', ['getArtists']);
		tracksService.getTrackDetails.and.returnValue(of(sampleDetails()));
		tracksService.distributeTrack.and.returnValue(of(undefined));
		tracksService.updateDistributionStatus.and.returnValue(of(undefined));
		tracksService.updateTrackStatus.and.returnValue(of(undefined));
		tracksService.updateTrack.and.returnValue(of(undefined));
		tracksService.deleteTrack.and.returnValue(of(undefined));
		dspsService.getDsps.and.returnValue(of(sampleDsps()));
		artistsService.getArtists.and.returnValue(of([{ id: 1, name: 'Noura Vale', email: 'noura.vale@example.test', country: 'Egypt' }]));
		routeParams = new BehaviorSubject(convertToParamMap({ id: '1' }));

		await TestBed.configureTestingModule({
			imports: [TrackDetailsPageComponent],
			providers: [
				provideRouter([{ path: 'tracks', component: TrackDetailsPageComponent }]),
				{ provide: TracksService, useValue: tracksService },
				{ provide: DspsService, useValue: dspsService },
				{ provide: ArtistsService, useValue: artistsService },
				{ provide: ActivatedRoute, useValue: { paramMap: routeParams.asObservable() } },
			],
		}).compileComponents();

		fixture = TestBed.createComponent(TrackDetailsPageComponent);
		fixture.detectChanges();
	});

	it('loads and renders track, compact artist, and distribution data', () => {
		const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
		expect(tracksService.getTrackDetails).toHaveBeenCalledOnceWith(1);
		expect(text).toContain('Cairo After Rain');
		expect(text).toContain('Noura Vale');
		expect(text).toContain('View artist details');
		expect(text).not.toContain('noura.vale@example.test');
		expect(text).not.toContain('YouTube Music');
		expect(text).toContain('EGNVA2400001');
		expect(text).toContain('Spotify');
		expect(text).toContain('Apple Music');
		expect(text).toContain('Live');
		expect(fixture.nativeElement.querySelectorAll('.distribution-item').length).toBe(2);
		expect(fixture.nativeElement.querySelector('time')?.getAttribute('datetime')).toBe('2026-10-28T22:11:30.5704398');
	});

	it('shows a loading state while the track response is pending', () => {
		const response = new Subject<TrackDetails>();
		tracksService.getTrackDetails.and.returnValue(response.asObservable());
		routeParams.next(convertToParamMap({ id: '2' }));
		fixture.detectChanges();

		expect(fixture.componentInstance.state()).toBe('loading');
		expect(fixture.nativeElement.querySelector('.details-loading')).toBeTruthy();
		response.next(sampleDetails(2));
		fixture.detectChanges();
		expect(fixture.componentInstance.state()).toBe('loaded');
	});

	it('shows the not-found state for a backend 404', () => {
		tracksService.getTrackDetails.and.returnValue(throwError(() => new HttpErrorResponse({ status: 404, statusText: 'Not Found' })));
		routeParams.next(convertToParamMap({ id: '999999' }));
		fixture.detectChanges();

		expect(fixture.componentInstance.state()).toBe('not-found');
		expect(fixture.nativeElement.textContent).toContain('Track not found');
	});

	it('shows an invalid-ID state without making a detail request', () => {
		tracksService.getTrackDetails.calls.reset();
		routeParams.next(convertToParamMap({ id: 'bad-id' }));
		fixture.detectChanges();

		expect(fixture.componentInstance.state()).toBe('invalid');
		expect(fixture.nativeElement.textContent).toContain('valid ID');
		expect(tracksService.getTrackDetails).not.toHaveBeenCalled();
	});

	it('renders a clear state when a track has no distributions', () => {
		tracksService.getTrackDetails.and.returnValue(of({ ...sampleDetails(), distributions: [] }));
		routeParams.next(convertToParamMap({ id: '3' }));
		fixture.detectChanges();

		expect(fixture.nativeElement.textContent).toContain('No distributions yet');
		expect(fixture.nativeElement.querySelectorAll('.distribution-item').length).toBe(0);
	});

	it('handles incomplete artist data without fabricating fields', () => {
		tracksService.getTrackDetails.and.returnValue(of({ ...sampleDetails(), artist: { id: 1, name: '', email: '', country: '' } }));
		routeParams.next(convertToParamMap({ id: '4' }));
		fixture.detectChanges();

		expect(fixture.nativeElement.textContent).toContain('Not provided');
		expect(fixture.nativeElement.querySelector('.artist-panel')).toBeTruthy();
	});

	it('shows a retryable general API error', () => {
		tracksService.getTrackDetails.and.returnValue(throwError(() => new Error('offline')));
		routeParams.next(convertToParamMap({ id: '5' }));
		fixture.detectChanges();

		expect(fixture.componentInstance.state()).toBe('error');
		expect(fixture.nativeElement.textContent).toContain('Details are unavailable');
		expect(fixture.nativeElement.querySelector('.details-state button')).toBeTruthy();
	});

	it('keeps details visible when the distribution catalog request fails', () => {
		dspsService.getDsps.and.returnValue(throwError(() => new Error('offline')));
		dspsService.getDsps.calls.reset();
		fixture.componentInstance.loadDspCatalog();
		fixture.detectChanges();

		expect(fixture.componentInstance.state()).toBe('loaded');
		expect(fixture.nativeElement.textContent).toContain('Cairo After Rain');
		expect(fixture.componentInstance.dspCatalogError()).toBeTrue();
	});

	it('opens and closes the distribution dialog', () => {
		fixture.componentInstance.openDistributionDialog();
		fixture.detectChanges();
		expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeTruthy();

		fixture.componentInstance.closeDistributionDialog();
		fixture.detectChanges();
		expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
	});

	it('prevents selecting DSPs already associated with the track', () => {
		fixture.componentInstance.openDistributionDialog();
		fixture.componentInstance.toggleDsp(1);
		fixture.componentInstance.toggleDsp(3);

		expect(fixture.componentInstance.selectedDspIds()).toEqual([3]);
		expect(fixture.componentInstance.connectedDspIds().has(1)).toBeTrue();
	});

	it('requires a valid selection and prevents duplicate IDs in the request', () => {
		fixture.componentInstance.openDistributionDialog();
		fixture.componentInstance.submitDistribution();
		expect(tracksService.distributeTrack).not.toHaveBeenCalled();
		expect(fixture.componentInstance.distributionError()).toContain('Select at least one');

		fixture.componentInstance.selectedDspIds.set([3, 3, 4]);
		fixture.componentInstance.submitDistribution();
		expect(tracksService.distributeTrack).toHaveBeenCalledOnceWith(1, [3, 4]);
	});

	it('submits selected DSPs, closes on success, and refreshes the track details', () => {
		fixture.componentInstance.openDistributionDialog();
		fixture.componentInstance.toggleDsp(3);
		fixture.componentInstance.toggleDsp(4);
		const refreshedDetails = {
			...sampleDetails(),
			distributions: [...(sampleDetails().distributions ?? []), {
				id: 3,
				dspId: 3,
				dspName: 'YouTube Music',
				submittedAt: '2026-11-01T12:00:00Z',
				status: 'Submitted',
			}],
		};
		tracksService.getTrackDetails.and.returnValue(of(refreshedDetails));

		fixture.componentInstance.submitDistribution();
		fixture.detectChanges();

		expect(tracksService.distributeTrack).toHaveBeenCalledOnceWith(1, [3, 4]);
		expect(tracksService.getTrackDetails).toHaveBeenCalledTimes(2);
		expect(fixture.componentInstance.distributionDialogOpen()).toBeFalse();
		expect(fixture.componentInstance.distributionSuccess()).toContain('completed');
		expect(fixture.componentInstance.details()?.distributions?.length).toBe(3);
	});

	it('keeps the dialog and selections after a distribution request fails', () => {
		tracksService.distributeTrack.and.returnValue(throwError(() => new HttpErrorResponse({
			status: 409,
			statusText: 'Conflict',
			error: { ErrorMessage: 'DSP is already connected.' },
		})));
		fixture.componentInstance.openDistributionDialog();
		fixture.componentInstance.toggleDsp(3);
		fixture.componentInstance.submitDistribution();
		fixture.detectChanges();

		expect(fixture.componentInstance.distributionDialogOpen()).toBeTrue();
		expect(fixture.componentInstance.selectedDspIds()).toEqual([3]);
		expect(fixture.componentInstance.distributionError()).toBe('DSP is already connected.');
	});

	it('prevents duplicate submissions while the request is pending', () => {
		const pendingRequest = new Subject<void>();
		tracksService.distributeTrack.and.returnValue(pendingRequest.asObservable());
		fixture.componentInstance.openDistributionDialog();
		fixture.componentInstance.toggleDsp(3);
		fixture.componentInstance.submitDistribution();
		fixture.componentInstance.submitDistribution();

		expect(tracksService.distributeTrack).toHaveBeenCalledTimes(1);
		expect(fixture.componentInstance.distributionSubmitting()).toBeTrue();
		pendingRequest.next();
		pendingRequest.complete();
		expect(fixture.componentInstance.distributionSubmitting()).toBeFalse();
	});

	it('reports distribution success separately when the details refresh fails', () => {
		let detailRequestCount = 1;
		tracksService.getTrackDetails.and.callFake(() => {
			detailRequestCount += 1;
			return detailRequestCount === 1 ? of(sampleDetails()) : throwError(() => new Error('refresh failed'));
		});
		fixture.componentInstance.openDistributionDialog();
		fixture.componentInstance.toggleDsp(3);
		fixture.componentInstance.submitDistribution();
		fixture.detectChanges();

		expect(fixture.componentInstance.distributionDialogOpen()).toBeFalse();
		expect(fixture.componentInstance.distributionSuccess()).toContain('completed');
		expect(fixture.componentInstance.detailsRefreshError()).toContain('Distribution succeeded');
		expect(fixture.componentInstance.connectedDspIds().has(3)).toBeTrue();
		expect(fixture.componentInstance.isDspRefreshPending(3)).toBeTrue();
		expect(fixture.nativeElement.textContent).toContain('Retry refresh');
	});

	it('blocks opening a second distribution dialog during a details refresh', () => {
		fixture.componentInstance.detailsRefreshing.set(true);
		fixture.componentInstance.openDistributionDialog();

		expect(fixture.componentInstance.distributionDialogOpen()).toBeFalse();
	});

	it('updates the track status with the numeric enum value', () => {
		fixture.componentInstance.trackStatusSelection.set(2);
		fixture.componentInstance.updateTrackStatus();
		expect(tracksService.updateTrackStatus).toHaveBeenCalledOnceWith(1, 2);
	});

	it('updates an individual distribution status with its numeric enum value', () => {
		fixture.componentInstance.distributionStatusSelections.set({ 1: 3 });
		fixture.componentInstance.updateDistributionStatus(1);
		expect(tracksService.updateDistributionStatus).toHaveBeenCalledOnceWith(1, 3);
	});

	it('opens the edit dialog with current track values', () => {
		fixture.componentInstance.openEditDialog();
		fixture.detectChanges();

		expect(fixture.componentInstance.editDialogOpen()).toBeTrue();
		expect(fixture.componentInstance.editForm.controls.title.value).toBe('Cairo After Rain');
		expect(fixture.componentInstance.editForm.controls.artistId.value).toBe('1');
		expect(fixture.nativeElement.querySelector('[aria-labelledby="edit-track-title"]')).toBeTruthy();
	});

	it('blocks invalid edit submission and submits the exact PUT body', () => {
		fixture.componentInstance.openEditDialog();
		fixture.componentInstance.editForm.controls.title.setValue('');
		fixture.componentInstance.submitTrackEdit();
		expect(tracksService.updateTrack).not.toHaveBeenCalled();

		fixture.componentInstance.editForm.setValue({
			title: 'Cairo After Rain Revised',
			isrc: 'EGNVA240001',
			genre: 'Indie Pop',
			releaseDate: '2024-02-09',
			artistId: '1',
		});
		fixture.componentInstance.submitTrackEdit();
		expect(tracksService.updateTrack).not.toHaveBeenCalled();
		expect(fixture.componentInstance.editError()).toBe('Use 2 English letters, 3 letters or numbers, then 7 numbers.');

		fixture.componentInstance.editForm.controls.isrc.setValue('EGNVA24000A1');
		fixture.componentInstance.submitTrackEdit();
		expect(tracksService.updateTrack).not.toHaveBeenCalled();
		expect(fixture.componentInstance.editForm.controls.isrc.hasError('pattern')).toBeTrue();
		fixture.componentInstance.editForm.controls.isrc.setValue('EGNVA2400001');
		expect(fixture.componentInstance.editForm.controls.isrc.valid).toBeTrue();

		fixture.componentInstance.editForm.setValue({
			title: 'Cairo After Rain Revised',
			isrc: 'EGNVA2400001',
			genre: 'Indie Pop',
			releaseDate: '2024-02-09',
			artistId: '1',
		});
		fixture.componentInstance.submitTrackEdit();
		expect(tracksService.updateTrack).toHaveBeenCalledOnceWith(1, {
			title: 'Cairo After Rain Revised',
			isrc: 'EGNVA2400001',
			genre: 'Indie Pop',
			releaseDate: '2024-02-09',
			artistId: 1,
		});
	});

	it('opens delete confirmation and keeps the track until confirmed', () => {
		fixture.componentInstance.openDeleteDialog();
		fixture.detectChanges();

		expect(fixture.componentInstance.deleteDialogOpen()).toBeTrue();
		expect(tracksService.deleteTrack).not.toHaveBeenCalled();
		fixture.componentInstance.closeDeleteDialog();
		fixture.detectChanges();
		expect(fixture.componentInstance.deleteDialogOpen()).toBeFalse();
	});

	it('deletes the track only after explicit confirmation', () => {
		fixture.componentInstance.openDeleteDialog();
		fixture.componentInstance.confirmDeleteTrack();
		expect(tracksService.deleteTrack).toHaveBeenCalledOnceWith(1);
	});

	it('initializes status dropdown selections to the current track and distribution statuses', () => {
		expect(fixture.componentInstance.trackStatusSelection()).toBe(3);
		expect(fixture.componentInstance.distributionStatusSelections()).toEqual({ 1: 2, 2: 2 });
	});
});

function sampleDetails(id = 1): TrackDetails {
	return {
		id,
		title: 'Cairo After Rain',
		isrc: 'EGNVA2400001',
		genre: 'Indie Pop',
		releaseDate: '2024-02-09',
		status: 'Distributed',
		artist: { id: 1, name: 'Noura Vale', email: 'noura.vale@example.test', country: 'Egypt' },
		distributions: [
			{ id: 1, dspId: 1, dspName: 'Spotify', submittedAt: '2026-10-28T22:11:30.5704398', status: 'Live' },
			{ id: 2, dspId: 2, dspName: 'Apple Music', submittedAt: '2026-10-28T22:11:30.5714179', status: 'Live' },
		],
	};
}

function sampleDsps(): Dsp[] {
	return [{ id: 2, name: 'Apple Music' }, { id: 1, name: 'Spotify' }, { id: 3, name: 'YouTube Music' }, { id: 4, name: 'Catalog DSP' }];
}