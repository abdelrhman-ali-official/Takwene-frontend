import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Artist } from './tracks.models';

export interface ArtistRequest {
	name: string;
	email: string;
	country: string;
}

@Injectable({ providedIn: 'root' })
export class ArtistsService {
	private readonly http = inject(HttpClient);

	getArtists(): Observable<Artist[]> {
		return this.http.get<Artist[]>('/api/Artists');
	}

	getArtist(id: number): Observable<Artist> {
		return this.http.get<Artist>(`/api/Artists/${id}`);
	}

	createArtist(request: ArtistRequest): Observable<void> {
		return this.http.post<unknown>('/api/Artists', request).pipe(map(() => undefined));
	}

	updateArtist(id: number, request: ArtistRequest): Observable<void> {
		return this.http.put<unknown>(`/api/Artists/${id}`, request).pipe(map(() => undefined));
	}

	deleteArtist(id: number): Observable<void> {
		return this.http.delete<unknown>(`/api/Artists/${id}`).pipe(map(() => undefined));
	}
}