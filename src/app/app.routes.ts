import { Routes } from '@angular/router';

export const routes: Routes = [
	{
		path: '',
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
				path: 'tracks',
				loadComponent: () =>
					import('./features/tracks/tracks-page.component').then(
						(component) => component.TracksPageComponent,
					),
			},
			{
				path: 'artists',
				loadComponent: () =>
					import('./features/artists/artists-page.component').then(
						(component) => component.ArtistsPageComponent,
					),
			},
			{ path: '**', redirectTo: 'tracks' },
		],
	},
];
