import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, NgZone, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, distinctUntilChanged, map, switchMap, tap } from 'rxjs';

import {
	Artist,
	DistributionStatus,
	DistributionStatusValue,
	Dsp,
	TrackDetails,
	TrackStatus,
	TrackStatusValue,
	UpdateTrackRequest,
} from '../data/tracks.models';
import { ArtistsService } from '../data/artists.service';
import { DspsService } from '../data/dsps.service';
import { TracksService } from '../data/tracks.service';

type DetailsState = 'loading' | 'loaded' | 'not-found' | 'invalid' | 'error';

@Component({
	selector: 'app-track-details-page',
	standalone: true,
	imports: [DatePipe, ReactiveFormsModule, RouterLink],
	templateUrl: './track-details-page.component.html',
	styleUrl: './track-details-page.component.scss',
})
export class TrackDetailsPageComponent implements OnInit {
	private readonly route = inject(ActivatedRoute);
	private readonly tracksService = inject(TracksService);
	private readonly dspsService = inject(DspsService);
	private readonly artistsService = inject(ArtistsService);
	private readonly formBuilder = inject(FormBuilder);
	private readonly router = inject(Router);
	private readonly destroyRef = inject(DestroyRef);
	private readonly ngZone = inject(NgZone);

	readonly details = signal<TrackDetails | null>(null);
	readonly state = signal<DetailsState>('loading');
	readonly errorMessage = signal('');
	readonly dspCatalog = signal<Dsp[]>([]);
	readonly dspCatalogLoading = signal(true);
	readonly dspCatalogError = signal(false);
	readonly currentTrackId = signal<number | null>(null);
	readonly distributionDialogOpen = signal(false);
	readonly selectedDspIds = signal<number[]>([]);
	readonly distributionSubmitting = signal(false);
	readonly distributionError = signal('');
	readonly distributionSuccess = signal('');
	readonly detailsRefreshError = signal('');
	readonly detailsRefreshing = signal(false);
	readonly pendingDspIds = signal<number[]>([]);
	readonly trackStatusOptions: ReadonlyArray<{ label: TrackStatus; value: TrackStatusValue }> = [
		{ label: 'Draft', value: 1 },
		{ label: 'Submitted', value: 2 },
		{ label: 'Distributed', value: 3 },
	];
	readonly distributionStatusOptions: ReadonlyArray<{ label: DistributionStatus; value: DistributionStatusValue }> = [
		{ label: 'Pending', value: 1 },
		{ label: 'Live', value: 2 },
		{ label: 'Rejected', value: 3 },
	];
	readonly trackStatusSelection = signal<TrackStatusValue | null>(null);
	readonly trackStatusUpdating = signal(false);
	readonly trackStatusError = signal('');
	readonly distributionStatusSelections = signal<Partial<Record<number, DistributionStatusValue>>>({});
	readonly updatingDistributionIds = signal<number[]>([]);
	readonly distributionStatusErrorId = signal<number | null>(null);
	readonly distributionStatusError = signal('');
	readonly managementSuccess = signal('');
	readonly managementRefreshing = signal(false);
	readonly managementRefreshError = signal('');
	readonly editDialogOpen = signal(false);
	readonly editSubmitting = signal(false);
	readonly editError = signal('');
	readonly artists = signal<Artist[]>([]);
	readonly artistsLoading = signal(false);
	readonly artistsError = signal('');
	readonly editForm = this.formBuilder.nonNullable.group({
		title: ['', Validators.required],
		isrc: ['', [Validators.required, Validators.pattern(/^[A-Za-z]{2}[A-Za-z0-9]{3}\d{7}$/)]],
		genre: ['', Validators.required],
		releaseDate: this.formBuilder.control('', Validators.required),
		artistId: ['', Validators.required],
	});
	readonly deleteDialogOpen = signal(false);
	readonly deleteSubmitting = signal(false);
	readonly deleteError = signal('');
	readonly anyManagementBusy = computed(() =>
		this.trackStatusUpdating() ||
		this.updatingDistributionIds().length > 0 ||
		this.editSubmitting() ||
		this.deleteSubmitting() ||
		this.managementRefreshing(),
	);
	readonly connectedDspIds = computed(() => new Set([
		...(this.details()?.distributions ?? []).map((distribution) => distribution.dspId),
		...this.pendingDspIds(),
	]));
	readonly selectableDsps = computed(() => this.dspCatalog().filter((dsp) => !this.connectedDspIds().has(dsp.id)));
	readonly canSubmitDistribution = computed(() => {
		const catalogIds = new Set(this.selectableDsps().map((dsp) => dsp.id));
		return this.selectedDspIds().some((id) => catalogIds.has(id));
	});

	ngOnInit(): void {
		this.loadDspCatalog();
		this.route.paramMap.pipe(
			map((params) => parseTrackId(params.get('id'))),
			distinctUntilChanged(),
			tap((id) => {
				this.currentTrackId.set(id);
				this.details.set(null);
				this.errorMessage.set('');
				this.distributionDialogOpen.set(false);
				this.selectedDspIds.set([]);
				this.distributionError.set('');
				this.distributionSuccess.set('');
				this.detailsRefreshError.set('');
				this.pendingDspIds.set([]);
				this.state.set(id === null ? 'invalid' : 'loading');
			}),
			switchMap((id) => {
				if (id === null) {
					return EMPTY;
				}
				return this.tracksService.getTrackDetails(id).pipe(
					catchError((error: unknown) => {
						if (error instanceof HttpErrorResponse && error.status === 404) {
							this.state.set('not-found');
						} else {
						this.errorMessage.set(getDetailsErrorMessage(error));
						this.state.set('error');
						}
						return EMPTY;
					}),
				);
			}),
			takeUntilDestroyed(this.destroyRef),
		).subscribe((details) => {
			this.details.set(details);
			this.initializeManagementSelections();
			this.state.set('loaded');
		});
	}

	initializeManagementSelections(): void {
		const track = this.details();
		if (!track) {
			return;
		}
		const trackStatusValue = trackStatusValueFromName(track.status);
		this.trackStatusSelection.set(trackStatusValue);
		this.distributionStatusSelections.set(Object.fromEntries(
			(track.distributions ?? []).map((distribution) => [
				distribution.id,
				distributionStatusValueFromName(distribution.status),
			]),
		));
	}

	retryDetails(): void {
		const id = this.currentTrackId();
		if (id === null) {
			return;
		}
		this.state.set('loading');
		this.errorMessage.set('');
		this.tracksService.getTrackDetails(id).pipe(
			takeUntilDestroyed(this.destroyRef),
		).subscribe({
			next: (details) => {
				this.details.set(details);
				this.initializeManagementSelections();
				this.state.set('loaded');
			},
			error: (error: unknown) => {
				if (error instanceof HttpErrorResponse && error.status === 404) {
					this.state.set('not-found');
				} else {
					this.errorMessage.set(getDetailsErrorMessage(error));
					this.state.set('error');
				}
			},
		});
	}

	loadDspCatalog(): void {
		this.dspCatalogLoading.set(true);
		this.dspCatalogError.set(false);
		this.dspsService.getDsps().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: (dsps) => {
				this.dspCatalog.set(dsps);
				this.dspCatalogLoading.set(false);
			},
			error: () => {
				this.dspCatalogError.set(true);
				this.dspCatalogLoading.set(false);
			},
		});
	}

	fieldValue(value: string | null | undefined): string {
		return value?.trim() || 'Not provided';
	}

	openDistributionDialog(): void {
		if (this.state() !== 'loaded' || this.distributionSubmitting() || this.detailsRefreshing()) {
			return;
		}
		this.selectedDspIds.set([]);
		this.distributionError.set('');
		this.distributionDialogOpen.set(true);
	}

	closeDistributionDialog(): void {
		if (this.distributionSubmitting()) {
			return;
		}
		this.distributionDialogOpen.set(false);
		this.distributionError.set('');
	}

	isDspSelected(dspId: number): boolean {
		return this.selectedDspIds().includes(dspId);
	}

	isDspRefreshPending(dspId: number): boolean {
		return this.pendingDspIds().includes(dspId);
	}

	toggleDsp(dspId: number): void {
		if (this.connectedDspIds().has(dspId) || !this.dspCatalog().some((dsp) => dsp.id === dspId) || this.distributionSubmitting() || this.detailsRefreshing()) {
			return;
		}

		this.distributionError.set('');
		this.selectedDspIds.update((selected) => selected.includes(dspId)
			? selected.filter((id) => id !== dspId)
			: [...selected, dspId]);
	}

	submitDistribution(): void {
		const id = this.currentTrackId();
		const catalogIds = new Set(this.selectableDsps().map((dsp) => dsp.id));
		const dspIds = [...new Set(this.selectedDspIds())].filter((dspId) => catalogIds.has(dspId));
		if (id === null || dspIds.length === 0 || this.distributionSubmitting() || this.detailsRefreshing()) {
			if (dspIds.length === 0) {
				this.distributionError.set('Select at least one available DSP to continue.');
			}
			return;
		}

		this.distributionSubmitting.set(true);
		this.distributionError.set('');
		this.tracksService.distributeTrack(id, dspIds).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: () => {
				this.distributionSubmitting.set(false);
				this.distributionDialogOpen.set(false);
				this.selectedDspIds.set([]);
				this.pendingDspIds.update((pending) => [...new Set([...pending, ...dspIds])]);
				this.distributionSuccess.set('Distribution request completed.');
				this.refreshDetailsAfterDistribution(id);
			},
			error: (error: unknown) => {
				this.distributionError.set(getDistributionErrorMessage(error));
				this.distributionSubmitting.set(false);
			},
		});
	}

	retryDetailsRefresh(): void {
		const id = this.currentTrackId();
		if (id !== null) {
			this.refreshDetailsAfterDistribution(id);
		}
	}

	private refreshDetailsAfterDistribution(id: number): void {
		this.detailsRefreshing.set(true);
		this.detailsRefreshError.set('');
		this.tracksService.getTrackDetails(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: (details) => {
				this.details.set(details);
					this.pendingDspIds.set([]);
				this.detailsRefreshing.set(false);
			},
			error: () => {
				this.detailsRefreshing.set(false);
				this.detailsRefreshError.set('Distribution succeeded, but the latest track details could not be refreshed.');
			},
		});
	}

	distributionStatusClass(status: string): string {
		return status.toLowerCase() === 'live' ? 'distribution-status--live' : 'distribution-status--default';
	}

	// Track status management
	setTrackStatusSelection(value: string): void {
		const numericValue = Number(value);
		if (numericValue === 1 || numericValue === 2 || numericValue === 3) {
			this.trackStatusSelection.set(numericValue);
		}
	}

	updateTrackStatus(): void {
		const id = this.currentTrackId();
		const status = this.trackStatusSelection();
		if (id === null || status === null || this.trackStatusUpdating() || this.anyManagementBusy()) {
			return;
		}
		this.trackStatusUpdating.set(true);
		this.trackStatusError.set('');
		this.managementSuccess.set('');
		this.tracksService.updateTrackStatus(id, status).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: () => {
				this.trackStatusUpdating.set(false);
				this.managementSuccess.set('Track status updated.');
				this.refreshAfterManagement(id);
			},
			error: (error: unknown) => {
				this.trackStatusUpdating.set(false);
				this.trackStatusError.set(getManagementErrorMessage(error, 'The track status could not be updated.'));
			},
		});
	}

	setDistributionStatusSelection(distributionId: number, value: string): void {
		const numericValue = Number(value);
		if (numericValue === 1 || numericValue === 2 || numericValue === 3) {
			this.distributionStatusSelections.update((selections) => ({ ...selections, [distributionId]: numericValue }));
		}
	}

	updateDistributionStatus(distributionId: number): void {
		const id = this.currentTrackId();
		const status = this.distributionStatusSelections()[distributionId];
		if (id === null || status === undefined || this.updatingDistributionIds().includes(distributionId) || this.anyManagementBusy()) {
			return;
		}
		this.updatingDistributionIds.update((ids) => [...ids, distributionId]);
		this.distributionStatusErrorId.set(null);
		this.distributionStatusError.set('');
		this.managementSuccess.set('');
		this.tracksService.updateDistributionStatus(distributionId, status).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: () => {
				this.updatingDistributionIds.update((ids) => ids.filter((pendingId) => pendingId !== distributionId));
				this.managementSuccess.set('DSP distribution status updated.');
				this.refreshAfterManagement(id);
			},
			error: (error: unknown) => {
				this.updatingDistributionIds.update((ids) => ids.filter((pendingId) => pendingId !== distributionId));
				this.distributionStatusErrorId.set(distributionId);
				this.distributionStatusError.set(getManagementErrorMessage(error, 'The distribution status could not be updated.'));
			},
		});
	}

	openEditDialog(): void {
		const track = this.details();
		if (!track || this.anyManagementBusy()) {
			return;
		}
		this.editError.set('');
		this.editForm.reset({
			title: track.title,
			isrc: track.isrc,
			genre: track.genre,
			releaseDate: normalizeDateInput(track.releaseDate),
			artistId: track.artist?.id?.toString() ?? '',
		});
		this.editDialogOpen.set(true);
		this.loadArtistsForEdit();
	}

	closeEditDialog(): void {
		if (this.editSubmitting()) {
			return;
		}
		this.editDialogOpen.set(false);
		this.editError.set('');
	}

	loadArtistsForEdit(): void {
		this.artistsLoading.set(true);
		this.artistsError.set('');
		this.artistsService.getArtists().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: (artists) => {
				this.artists.set(artists);
				this.artistsLoading.set(false);
			},
			error: () => {
				this.artistsLoading.set(false);
				this.artistsError.set('Artists could not be loaded.');
			},
		});
	}

	submitTrackEdit(): void {
		const id = this.currentTrackId();
		if (id === null || this.editSubmitting()) {
			return;
		}
		this.editForm.controls.title.setValue(this.editForm.controls.title.value.trim());
		this.editForm.controls.isrc.setValue(this.editForm.controls.isrc.value.trim());
		if (this.editForm.invalid) {
			this.editForm.markAllAsTouched();
			this.editError.set(this.editForm.controls.isrc.invalid
				? 'Use 2 English letters, 3 letters or numbers, then 7 numbers.'
				: 'Complete all track information fields before saving.');
			return;
		}
		const values = this.editForm.getRawValue();
		const artistId = Number(values.artistId);
		if (!Number.isSafeInteger(artistId) || artistId < 1) {
			this.editError.set('Select a valid artist.');
			return;
		}
		const request: UpdateTrackRequest = {
			title: values.title.trim(),
			isrc: values.isrc.trim(),
			genre: values.genre.trim(),
			releaseDate: String(values.releaseDate ?? ''),
			artistId,
		};
		this.editSubmitting.set(true);
		this.editError.set('');
		this.tracksService.updateTrack(id, request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: () => {
				this.editSubmitting.set(false);
				this.editDialogOpen.set(false);
				this.managementSuccess.set('Track information updated.');
				this.refreshAfterManagement(id);
			},
			error: (error: unknown) => {
				this.editSubmitting.set(false);
				this.editError.set(getManagementErrorMessage(error, 'The track could not be updated.'));
			},
		});
	}

	openDeleteDialog(): void {
		if (!this.details() || this.anyManagementBusy()) {
			return;
		}
		this.deleteError.set('');
		this.deleteDialogOpen.set(true);
	}

	closeDeleteDialog(): void {
		if (this.deleteSubmitting()) {
			return;
		}
		this.deleteDialogOpen.set(false);
		this.deleteError.set('');
	}

	confirmDeleteTrack(): void {
		const id = this.currentTrackId();
		if (id === null || this.deleteSubmitting()) {
			return;
		}
		this.deleteSubmitting.set(true);
		this.deleteError.set('');
		this.tracksService.deleteTrack(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: () => {
				this.deleteSubmitting.set(false);
				this.deleteDialogOpen.set(false);
				this.ngZone.run(() => void this.router.navigate(['/tracks']));
			},
			error: (error: unknown) => {
				this.deleteSubmitting.set(false);
				this.deleteError.set(getManagementErrorMessage(error, 'The track could not be deleted.'));
			},
		});
	}

	retryManagementRefresh(): void {
		const id = this.currentTrackId();
		if (id !== null) {
			this.refreshAfterManagement(id);
		}
	}

	private refreshAfterManagement(id: number): void {
		this.managementRefreshing.set(true);
		this.managementRefreshError.set('');
		this.tracksService.getTrackDetails(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: (details) => {
				this.details.set(details);
				this.initializeManagementSelections();
				this.managementRefreshing.set(false);
			},
			error: () => {
				this.managementRefreshing.set(false);
				this.managementRefreshError.set('The update succeeded, but the latest track details could not be refreshed.');
			},
		});
	}
}

function parseTrackId(value: string | null): number | null {
	if (!value || !/^\d+$/.test(value)) {
		return null;
	}
	const id = Number(value);
	return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function getDetailsErrorMessage(error: unknown): string {
	if (error instanceof HttpErrorResponse && error.status === 0) {
		return 'Unable to reach the track catalog. Check your connection and try again.';
	}
	return 'Track details could not be loaded right now.';
}

function getDistributionErrorMessage(error: unknown): string {
	if (!(error instanceof HttpErrorResponse)) {
		return 'The distribution request could not be completed. Try again.';
	}
	if (error.status === 0) {
		return 'Unable to reach the distribution service. Check your connection and try again.';
	}
	if (error.status === 400) {
		return getBackendErrorMessage(error.error) ?? 'The selected DSPs could not be distributed for this track.';
	}
	if (error.status === 401) {
		return 'Your session has expired. Sign in again to distribute this track.';
	}
	if (error.status === 403) {
		return 'You do not have permission to distribute this track.';
	}
	if (error.status === 409) {
		return getBackendErrorMessage(error.error) ?? 'One or more selected DSPs may already be associated with this track.';
	}
	if (error.status >= 500) {
		return 'The distribution service is temporarily unavailable. Try again later.';
	}
	return getBackendErrorMessage(error.error) ?? 'The distribution request could not be completed. Try again.';
}

function getEditErrorMessage(error: unknown): string {
	if (error instanceof HttpErrorResponse && error.status === 400) {
		return getBackendErrorMessage(error.error) ?? 'Invalid data. Please check your input and try again.';
	}
	return 'Failed to update track details. Please try again.';
}

function getStatusUpdateErrorMessage(error: unknown): string {
	if (error instanceof HttpErrorResponse && error.status === 400) {
		return getBackendErrorMessage(error.error) ?? 'Invalid status update. Please try again.';
	}
	return 'Failed to update status. Please try again.';
}

function getDeleteErrorMessage(error: unknown): string {
	if (error instanceof HttpErrorResponse && error.status === 403) {
		return 'You do not have permission to delete this track.';
	}
	if (error instanceof HttpErrorResponse && error.status === 404) {
		return 'Track not found.';
	}
	return 'Failed to delete track. Please try again.';
}

function getBackendErrorMessage(value: unknown): string | null {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		return null;
	}
	const body = value as Record<string, unknown>;
	for (const key of ['ErrorMessage', 'errorMessage', 'message', 'title']) {
		const message = body[key];
		if (typeof message === 'string' && message.trim()) {
			return message.trim();
		}
	}
	const errors = body['errors'] ?? body['Errors'];
	if (typeof errors === 'object' && errors !== null && !Array.isArray(errors)) {
		const messages = Object.values(errors as Record<string, unknown>).flatMap((entry) => Array.isArray(entry) ? entry : [entry]);
		const readable = messages.filter((message): message is string => typeof message === 'string' && message.trim().length > 0);
		return readable.length > 0 ? [...new Set(readable)].join(' ') : null;
	}
	return null;
}

function normalizeDateInput(date: string | null | undefined): string {
	if (!date) {
		return '';
	}
	const match = /^\d{4}-\d{2}-\d{2}/.exec(date);
	return match ? match[0] : '';
}

function trackStatusValueFromName(status: string): TrackStatusValue | null {
	if (status === 'Draft') return 1;
	if (status === 'Submitted') return 2;
	if (status === 'Distributed') return 3;
	return null;
}

function distributionStatusValueFromName(status: string): DistributionStatusValue {
	if (status === 'Pending') return 1;
	if (status === 'Rejected') return 3;
	return 2;
}

function getManagementErrorMessage(error: unknown, fallback: string): string {
	if (error instanceof HttpErrorResponse) {
		if (error.status === 0) return 'Unable to reach the server. Check your connection and try again.';
		if (error.status === 400) return getBackendErrorMessage(error.error) ?? 'The submitted information is invalid.';
		if (error.status === 401) return 'Your session has expired. Sign in again.';
		if (error.status === 403) return 'You do not have permission to perform this action.';
		if (error.status === 404) return 'The track or distribution could not be found.';
		if (error.status === 409) return getBackendErrorMessage(error.error) ?? 'The requested change conflicts with current data.';
		if (error.status >= 500) return 'The service is temporarily unavailable. Try again later.';
		return getBackendErrorMessage(error.error) ?? fallback;
	}
	return fallback;
}