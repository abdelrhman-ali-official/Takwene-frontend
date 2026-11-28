import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Artist } from './tracks.models';

@Injectable({ providedIn: 'root' })
export class ArtistsService {
	private readonly http = inject(HttpClient);

	getArtists(): Observable<Artist[]> {
		return this.http.get<Artist[]>('/api/Artists');
	}
}