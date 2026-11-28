import { Routes } from '@angular/router';

import { authGuard, authRoutesMatch } from './core/guards/auth.guard';

export const routes: Routes = [
	{
		path: '',
		canMatch: [authRoutesMatch],
		loadChildren: () => import('./features/auth/auth.routes').then((module) => module.authRoutes),
	},
	{
		path: '',
		canActivate: [authGuard],
		loadComponent: () =>
			import('./layout/dashboard-layout/dashboard-layout.component').then(
				(component) => component.DashboardLayoutComponent,
			),
		children: [
			{
				path: '',
				pathMatch: 'full',
				loadComponent: () =>
					import('./features/dashboard-home/dashboard-home.component').then(
						(component) => component.DashboardHomeComponent,
					),
			},
			{
				path: 'tracks/:id',
				loadComponent: () =>
					import('./features/tracks/track-details/track-details-page.component').then(
						(component) => component.TrackDetailsPageComponent,
					),
			},
			{
				path: 'tracks',
				loadComponent: () =>
					import('./features/tracks/tracks-page.component').then(
						(component) => component.TracksPageComponent,
					),
			},
			{
				path: 'artists/:id',
				loadComponent: () =>
					import('./features/artists/artist-details/artist-details-page.component').then(
						(component) => component.ArtistDetailsPageComponent,
					),
			},
			{
				path: 'artists',
				loadComponent: () =>
					import('./features/artists/artists-page.component').then(
						(component) => component.ArtistsPageComponent,
					),
			},
			{
				path: 'dsps',
				loadComponent: () =>
					import('./features/dsps/dsps-page.component').then(
						(component) => component.DspsPageComponent,
					),
			},
			{ path: '**', redirectTo: 'tracks' },
		],
	},
];
