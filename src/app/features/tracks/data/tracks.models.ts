export type TrackStatus = 'Draft' | 'Submitted' | 'Distributed';
export type TrackStatusValue = 1 | 2 | 3;
export type DistributionStatus = 'Pending' | 'Live' | 'Rejected';
export type DistributionStatusValue = 1 | 2 | 3;

export interface UpdateTrackRequest {
	title: string;
	isrc: string;
	genre: string;
	releaseDate: string;
	artistId: number;
}

export interface CreateTrackRequest {
	title: string;
	isrc: string;
	genre: string;
	releaseDate: string;
	artistId: number;
}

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

export interface TrackDistribution {
	id: number;
	dspId: number;
	dspName: string;
	submittedAt: string;
	status: string;
}

export interface TrackDetails {
	id: number;
	title: string;
	isrc: string;
	genre: string;
	releaseDate: string;
	status: string;
	artist: Artist | null;
	distributions?: TrackDistribution[];
}

export interface Dsp {
	id: number;
	name: string;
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