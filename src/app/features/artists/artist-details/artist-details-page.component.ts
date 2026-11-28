import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, catchError, map, switchMap, tap } from 'rxjs';

import { Artist } from '../../tracks/data/tracks.models';
import { ArtistsService } from '../../tracks/data/artists.service';

@Component({
	selector: 'app-artist-details-page',
	standalone: true,
	imports: [RouterLink],
	templateUrl: './artist-details-page.component.html',
	styleUrl: './artist-details-page.component.scss',
})
export class ArtistDetailsPageComponent implements OnInit {
	private readonly route = inject(ActivatedRoute);
	private readonly artistsService = inject(ArtistsService);
	private readonly destroyRef = inject(DestroyRef);

	readonly artist = signal<Artist | null>(null);
	readonly loading = signal(true);
	readonly notFound = signal(false);
	readonly errorMessage = signal('');
	readonly currentId = signal<number | null>(null);

	ngOnInit(): void {
		this.route.paramMap.pipe(
			map((params) => parseId(params.get('id'))),
			tap((id) => {
				this.currentId.set(id);
				this.artist.set(null);
				this.notFound.set(false);
				this.errorMessage.set('');
				this.loading.set(true);
			}),
			switchMap((id) => {
				if (id === null) {
					this.loading.set(false);
					this.notFound.set(true);
					return EMPTY;
				}
				return this.artistsService.getArtist(id).pipe(catchError((error: unknown) => {
					this.loading.set(false);
					if (error instanceof HttpErrorResponse && error.status === 404) {
						this.notFound.set(true);
					} else {
						this.errorMessage.set(error instanceof HttpErrorResponse && error.status === 0
							? 'Unable to reach the artist catalog.'
							: 'Artist details could not be loaded.');
					}
					return EMPTY;
				}));
			}),
			takeUntilDestroyed(this.destroyRef),
		).subscribe((artist) => {
			this.artist.set(artist);
			this.loading.set(false);
		});
	}

	retry(): void {
		const id = this.currentId();
		if (id === null) return;
		this.loading.set(true);
		this.errorMessage.set('');
		this.artistsService.getArtist(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: (artist) => {
				this.artist.set(artist);
				this.loading.set(false);
			},
			error: (error: unknown) => {
				this.loading.set(false);
				this.notFound.set(error instanceof HttpErrorResponse && error.status === 404);
				this.errorMessage.set(error instanceof HttpErrorResponse && error.status === 404 ? '' : 'Artist details could not be loaded.');
			},
		});
	}
}

function parseId(value: string | null): number | null {
	if (!value || !/^\d+$/.test(value)) return null;
	const id = Number(value);
	return Number.isSafeInteger(id) && id > 0 ? id : null;
}
