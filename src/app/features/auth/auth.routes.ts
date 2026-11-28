import { Routes } from '@angular/router';

import { guestGuard } from '../../core/guards/auth.guard';

export const authRoutes: Routes = [
	{
		path: '',
		canActivate: [guestGuard],
		loadComponent: () => import('./auth-layout.component').then((module) => module.AuthLayoutComponent),
		children: [
			{
				path: 'login',
				loadComponent: () => import('./pages/login/login-page.component').then((module) => module.LoginPageComponent),
			},
			{
				path: 'register',
				loadComponent: () => import('./pages/register/register-page.component').then((module) => module.RegisterPageComponent),
			},
		],
	},
];