import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Artist, CreateTrackRequest, Track, TrackFilters, TrackStatus } from './data/tracks.models';
import { ArtistsService } from './data/artists.service';
import { TracksService } from './data/tracks.service';

@Component({
  selector: 'app-tracks-page',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  templateUrl: './tracks-page.component.html',
  styleUrl: './tracks-page.component.scss',
})
export class TracksPageComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly tracksService = inject(TracksService);
  private readonly artistsService = inject(ArtistsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly pageSizeOptions = [10, 20, 50];
  readonly genreOptions = [
    'Indie Pop',
    'Electronic',
    'Alternative Rock',
    'Folk',
    'Latin Pop',
    'Dance',
    'Ambient',
    'Singer-Songwriter',
  ];
  readonly statusOptions: TrackStatus[] = ['Draft', 'Submitted', 'Distributed'];
  readonly filtersForm = this.formBuilder.nonNullable.group({
    artistId: this.formBuilder.control({ value: '', disabled: true }),
    genre: '',
    status: '',
  });

  readonly tracks = signal<Track[]>([]);
  readonly artists = signal<Artist[]>([]);
  readonly totalCount = signal(0);
  readonly hasLoadedTracks = signal(false);
  readonly pageIndex = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(true);
  readonly artistsLoading = signal(true);
  readonly errorMessage = signal('');
  readonly artistsError = signal('');
  readonly appliedFilters = signal<TrackFilters>({});
  readonly artistNames = computed(() => new Map(this.artists().map((artist) => [artist.id, artist.name])));
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize())));
  readonly rangeStart = computed(() => this.totalCount() === 0 ? 0 : (this.pageIndex() - 1) * this.pageSize() + 1);
  readonly rangeEnd = computed(() => Math.min(this.pageIndex() * this.pageSize(), this.totalCount()));
  readonly hasActiveFilters = computed(() => {
    const filters = this.appliedFilters();
    return filters.artistId !== undefined || Boolean(filters.genre) || Boolean(filters.status);
  });

  readonly addDialogOpen = signal(false);
  readonly addSubmitting = signal(false);
  readonly addError = signal('');
  readonly addSuccess = signal('');
  readonly addArtistSearch = signal('');
  readonly filteredAddArtists = computed(() => {
    const query = this.addArtistSearch().trim().toLocaleLowerCase();
    if (!query) return this.artists();
    return this.artists().filter((artist) => artist.name.toLocaleLowerCase().includes(query));
  });
  readonly addForm = this.formBuilder.nonNullable.group({
    title: ['', Validators.required],
    isrc: ['', [Validators.required, Validators.pattern(/^[A-Za-z]{2}[A-Za-z0-9]{3}\d{7}$/)]],
    genre: ['', Validators.required],
    releaseDate: ['', Validators.required],
    artistId: ['', Validators.required],
  });

  ngOnInit(): void {
    this.loadArtists();
    this.loadTracks(1);
  }

  loadArtists(): void {
    this.artistsLoading.set(true);
    this.artistsError.set('');
    this.artistsService.getArtists().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (artists) => {
        this.artists.set(artists);
        this.artistsLoading.set(false);
        this.filtersForm.controls.artistId.enable();
      },
      error: () => {
        this.artistsError.set('Artist filters could not be loaded.');
        this.artistsLoading.set(false);
        this.filtersForm.controls.artistId.disable();
      },
    });
  }

  applyFilters(): void {
    const value = this.filtersForm.getRawValue();
    const artistId = value.artistId ? Number(value.artistId) : undefined;
    this.appliedFilters.set({
      ...(artistId !== undefined && Number.isInteger(artistId) ? { artistId } : {}),
      ...(value.genre ? { genre: value.genre } : {}),
      ...(value.status ? { status: value.status as TrackStatus } : {}),
    });
    this.loadTracks(1);
  }

  clearFilters(): void {
    this.filtersForm.reset({ artistId: '', genre: '', status: '' });
    this.appliedFilters.set({});
    this.loadTracks(1);
  }

  changePage(pageIndex: number): void {
    if (pageIndex < 1 || pageIndex > this.totalPages() || pageIndex === this.pageIndex()) {
      return;
    }
    this.loadTracks(pageIndex);
  }

  changePageSize(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    if (!this.pageSizeOptions.includes(value)) {
      return;
    }
    this.pageSize.set(value);
    this.loadTracks(1);
  }

  artistName(artistId: number): string {
    return this.artistNames().get(artistId) ?? 'Unknown artist';
  }

  retryTracks(): void {
    this.loadTracks(this.pageIndex());
  }

  openAddDialog(): void {
    this.addForm.reset({ title: '', isrc: '', genre: '', releaseDate: '', artistId: '' });
    this.addArtistSearch.set('');
    this.addError.set('');
    this.addSuccess.set('');
    this.addDialogOpen.set(true);
  }

  setAddArtistSearch(event: Event): void {
    this.addArtistSearch.set((event.target as HTMLInputElement).value);
    this.addForm.controls.artistId.setValue('');
  }

  closeAddDialog(): void {
    if (this.addSubmitting()) return;
    this.addDialogOpen.set(false);
    this.addError.set('');
  }

  submitAddTrack(): void {
    if (this.addSubmitting()) return;
    this.addForm.controls.title.setValue(this.addForm.controls.title.value.trim());
    this.addForm.controls.isrc.setValue(this.addForm.controls.isrc.value.trim());
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      return;
    }
    const values = this.addForm.getRawValue();
    const artistId = Number(values.artistId);
    if (!Number.isSafeInteger(artistId) || artistId < 1) {
      this.addError.set('Select a valid artist.');
      return;
    }
    const request: CreateTrackRequest = {
      title: values.title.trim(),
      isrc: values.isrc.trim(),
      genre: values.genre,
      releaseDate: values.releaseDate,
      artistId,
    };
    if (!request.title || !request.isrc) {
      this.addForm.controls.title.setValue(request.title);
      this.addForm.controls.isrc.setValue(request.isrc);
      this.addForm.markAllAsTouched();
      return;
    }
    this.addSubmitting.set(true);
    this.addError.set('');
    this.tracksService.createTrack(request).subscribe({
      next: () => {
        this.addSubmitting.set(false);
        this.addDialogOpen.set(false);
        this.addSuccess.set('Track created successfully.');
        this.filtersForm.reset({ artistId: '', genre: '', status: '' });
        this.appliedFilters.set({});
        this.loadTracks(1);
      },
      error: (error: unknown) => {
        this.addSubmitting.set(false);
        this.addError.set(error instanceof HttpErrorResponse && error.status === 0
          ? 'Unable to reach the server. Check your connection and try again.'
          : 'The track could not be created.');
      },
    });
  }

  private loadTracks(pageIndex: number): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.tracksService.getTracks({
      ...this.appliedFilters(),
      pageIndex,
      pageSize: this.pageSize(),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.tracks.set(response.items);
        this.totalCount.set(response.totalCount);
        this.hasLoadedTracks.set(true);
        this.pageIndex.set(response.pageIndex);
        this.pageSize.set(response.pageSize);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(getTracksErrorMessage(error));
        this.loading.set(false);
      },
    });
  }
}

function getTracksErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 0) {
    return 'Unable to reach the catalog. Check your connection and try again.';
  }
  return 'Tracks could not be loaded right now.';
}