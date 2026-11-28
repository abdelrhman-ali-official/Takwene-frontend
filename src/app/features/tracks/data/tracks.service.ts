import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { PaginatedResponse, Track, TrackQuery } from './tracks.models';

@Injectable({ providedIn: 'root' })
export class TracksService {
	private readonly http = inject(HttpClient);

	getTracks(query: TrackQuery): Observable<PaginatedResponse<Track>> {
		let params = new HttpParams()
			.set('pageIndex', query.pageIndex)
			.set('pageSize', query.pageSize);

		if (query.artistId !== undefined) {
			params = params.set('artistId', query.artistId);
		}
		if (query.genre) {
			params = params.set('genre', query.genre);
		}
		if (query.status) {
			params = params.set('status', query.status);
		}

		return this.http.get<PaginatedResponse<Track>>('/api/Tracks', { params });
	}
}