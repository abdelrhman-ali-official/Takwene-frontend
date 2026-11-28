import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Artist } from '../tracks/data/tracks.models';
import { ArtistRequest, ArtistsService } from '../tracks/data/artists.service';

interface CountryOption {
	code: string;
	name: string;
	flag: string;
}

@Component({
	selector: 'app-artists-page',
	standalone: true,
	imports: [ReactiveFormsModule, RouterLink],
	templateUrl: './artists-page.component.html',
	styleUrl: './artists-page.component.scss',
})
export class ArtistsPageComponent implements OnInit {
	private readonly artistsService = inject(ArtistsService);
	private readonly formBuilder = inject(FormBuilder);
	private readonly destroyRef = inject(DestroyRef);

	readonly artists = signal<Artist[]>([]);
	readonly artistSearch = signal('');
	readonly filteredArtists = computed(() => {
		const query = this.artistSearch().trim().toLocaleLowerCase();
		return query
			? this.artists().filter((artist) => artist.name.toLocaleLowerCase().includes(query))
			: this.artists();
	});
	readonly countries = createCountryOptions();
	readonly filteredCountries = computed(() => {
		const searchText = this.countrySearch().trim();
		const selectedCountry = this.form.controls.country.value;
		const query = (selectedCountry && searchText.endsWith(selectedCountry)
			? selectedCountry
			: searchText).toLocaleLowerCase();
		return query
			? this.countries.filter((country) => country.name.toLocaleLowerCase().includes(query))
			: this.countries;
	});
	readonly countrySearch = signal('');
	readonly countryOptionsOpen = signal(false);
	readonly loading = signal(true);
	readonly errorMessage = signal('');
	readonly successMessage = signal('');
	readonly dialogOpen = signal(false);
	readonly editingArtist = signal<Artist | null>(null);
	readonly submitting = signal(false);
	readonly submitError = signal('');
	readonly deleteDialogOpen = signal(false);
	readonly deletingArtist = signal<Artist | null>(null);
	readonly deleteSubmitting = signal(false);
	readonly deleteError = signal('');

	readonly form = this.formBuilder.nonNullable.group({
		name: ['', Validators.required],
		email: ['', [Validators.required, Validators.email]],
		country: ['', Validators.required],
	});

	ngOnInit(): void {
		this.loadArtists();
	}

	loadArtists(): void {
		this.loading.set(true);
		this.errorMessage.set('');
		this.artistsService.getArtists().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: (artists) => {
				this.artists.set(artists);
				this.loading.set(false);
			},
			error: (error: unknown) => {
				this.errorMessage.set(getArtistErrorMessage(error, 'Artists could not be loaded.'));
				this.loading.set(false);
			},
		});
	}

	openCreate(): void {
		this.editingArtist.set(null);
		this.form.reset({ name: '', email: '', country: '' });
		this.countrySearch.set('');
		this.countryOptionsOpen.set(false);
		this.submitError.set('');
		this.dialogOpen.set(true);
	}

	openEdit(artist: Artist): void {
		this.editingArtist.set(artist);
		this.form.reset({ name: artist.name, email: artist.email, country: artist.country });
		this.countrySearch.set(artist.country);
		this.countryOptionsOpen.set(false);
		this.submitError.set('');
		this.dialogOpen.set(true);
	}

	searchArtists(event: Event): void {
		this.artistSearch.set((event.target as HTMLInputElement).value);
	}

	clearArtistSearch(): void {
		this.artistSearch.set('');
	}

	searchCountries(event: Event): void {
		this.countrySearch.set((event.target as HTMLInputElement).value);
		this.form.controls.country.setValue('');
		this.countryOptionsOpen.set(true);
	}

	clearCountrySearch(): void {
		this.countrySearch.set('');
		this.form.controls.country.setValue('');
		this.countryOptionsOpen.set(true);
	}

	openCountryOptions(): void {
		this.countryOptionsOpen.set(true);
	}

	closeCountryOptions(): void {
		this.countryOptionsOpen.set(false);
	}

	selectCountry(country: CountryOption): void {
		this.form.controls.country.setValue(country.name);
		this.form.controls.country.markAsTouched();
		this.countrySearch.set(`${country.flag} ${country.name}`);
		this.countryOptionsOpen.set(false);
	}

	closeDialog(): void {
		if (this.submitting()) return;
		this.dialogOpen.set(false);
		this.submitError.set('');
	}

	submitArtist(): void {
		if (this.form.invalid || this.submitting()) {
			this.form.markAllAsTouched();
			return;
		}
		const request: ArtistRequest = this.form.getRawValue();
		const editing = this.editingArtist();
		this.submitting.set(true);
		this.submitError.set('');
		const operation = editing
			? this.artistsService.updateArtist(editing.id, request)
			: this.artistsService.createArtist(request);
		operation.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: () => {
				this.submitting.set(false);
				this.dialogOpen.set(false);
				this.successMessage.set(editing ? 'Artist updated successfully.' : 'Artist created successfully.');
				this.loadArtists();
			},
			error: (error: unknown) => {
				this.submitting.set(false);
				this.submitError.set(getArtistErrorMessage(error, 'The artist could not be saved.'));
			},
		});
	}

	openDelete(artist: Artist): void {
		this.deletingArtist.set(artist);
		this.deleteError.set('');
		this.deleteDialogOpen.set(true);
	}

	closeDelete(): void {
		if (this.deleteSubmitting()) return;
		this.deleteDialogOpen.set(false);
		this.deleteError.set('');
	}

	confirmDelete(): void {
		const artist = this.deletingArtist();
		if (!artist || this.deleteSubmitting()) return;
		this.deleteSubmitting.set(true);
		this.deleteError.set('');
		this.artistsService.deleteArtist(artist.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: () => {
				this.deleteSubmitting.set(false);
				this.deleteDialogOpen.set(false);
				this.deletingArtist.set(null);
				this.successMessage.set('Artist deleted successfully.');
				this.loadArtists();
			},
			error: (error: unknown) => {
				this.deleteSubmitting.set(false);
				this.deleteError.set(getArtistDeleteError(error));
			},
		});
	}
}

function getArtistErrorMessage(error: unknown, fallback: string): string {
	if (!(error instanceof HttpErrorResponse)) return fallback;
	if (error.status === 0) return 'Unable to reach the server. Check your connection and try again.';
	if (error.status >= 500) return 'The artist service is temporarily unavailable. Try again later.';
	const message = getBackendMessage(error.error);
	return message ?? fallback;
}

function getArtistDeleteError(error: unknown): string {
	if (error instanceof HttpErrorResponse) {
		if (error.status === 409) return 'This artist cannot be deleted because associated tracks exist.';
		return getArtistErrorMessage(error, 'The artist could not be deleted.');
	}
	return 'The artist could not be deleted.';
}

function getBackendMessage(value: unknown): string | null {
	if (typeof value !== 'object' || value === null) return null;
	const body = value as Record<string, unknown>;
	for (const key of ['ErrorMessage', 'errorMessage', 'message', 'title']) {
		const message = body[key];
		if (typeof message === 'string' && message.trim()) return message.trim();
	}
	const errors = body['errors'] ?? body['Errors'];
	if (typeof errors === 'object' && errors !== null && !Array.isArray(errors)) {
		const messages = Object.values(errors as Record<string, unknown>).flatMap((entry) => Array.isArray(entry) ? entry : [entry]);
		const readable = messages.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
		return readable.length ? [...new Set(readable)].join(' ') : null;
	}
	return null;
}

function createCountryOptions(): CountryOption[] {
	const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
	const countries: CountryOption[] = [];

	for (let first = 65; first <= 90; first += 1) {
		for (let second = 65; second <= 90; second += 1) {
			const code = String.fromCharCode(first, second);
			const name = displayNames.of(code);
			if (!name || name === code) continue;
			const flag = String.fromCodePoint(...[...code].map((letter) => letter.charCodeAt(0) + 127397));
			countries.push({ code, name, flag });
		}
	}

	return countries.sort((left, right) => left.name.localeCompare(right.name));
}