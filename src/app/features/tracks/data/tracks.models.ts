export type TrackStatus = 'Draft' | 'Submitted' | 'Distributed';

export interface Track {
	id: number;
	title: string;
	isrc: string;
	genre: string;
	releaseDate: string;
	artistId: number;
	status: TrackStatus;
}

export interface Artist {
	id: number;
	name: string;
	email: string;
	country: string;
}

export interface PaginatedResponse<T> {
	pageIndex: number;
	pageSize: number;
	totalCount: number;
	items: T[];
}

export interface TrackFilters {
	artistId?: number;
	genre?: string;
	status?: TrackStatus;
}

export interface TrackQuery extends TrackFilters {
	pageIndex: number;
	pageSize: number;
}