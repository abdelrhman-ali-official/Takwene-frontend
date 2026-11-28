import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import {
	DistributionStatusValue,
	CreateTrackRequest,
	PaginatedResponse,
	Track,
	TrackDetails,
	TrackQuery,
	TrackStatusValue,
	UpdateTrackRequest,
} from './tracks.models';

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

	getTrackDetails(id: number): Observable<TrackDetails> {
		return this.http.get<TrackDetails>(`/api/Tracks/${id}`);
	}

	distributeTrack(id: number, dspIds: number[]): Observable<void> {
		const uniqueDspIds = [...new Set(dspIds)];
		return this.http.post<unknown>(`/api/tracks/${id}/distribute`, { dspIds: uniqueDspIds }).pipe(
			map(() => undefined),
		);
	}

	updateDistributionStatus(distributionId: number, status: DistributionStatusValue): Observable<void> {
		return this.http.patch<unknown>(`/api/distributions/${distributionId}/status`, { status }).pipe(
			map(() => undefined),
		);
	}

	updateTrackStatus(id: number, status: TrackStatusValue): Observable<void> {
		return this.http.patch<unknown>(`/api/Tracks/${id}/status`, { status }).pipe(
			map(() => undefined),
		);
	}

	updateTrack(id: number, request: UpdateTrackRequest): Observable<void> {
		return this.http.put<unknown>(`/api/Tracks/${id}`, request).pipe(
			map(() => undefined),
		);
	}

	deleteTrack(id: number): Observable<void> {
		return this.http.delete<unknown>(`/api/Tracks/${id}`).pipe(
			map(() => undefined),
		);
	}

	createTrack(request: CreateTrackRequest): Observable<void> {
		return this.http.post<unknown>('/api/Tracks', request).pipe(map(() => undefined));
	}
}