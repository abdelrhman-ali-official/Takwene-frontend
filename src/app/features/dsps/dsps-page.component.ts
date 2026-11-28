import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Dsp } from '../tracks/data/tracks.models';
import { DspsService } from '../tracks/data/dsps.service';

@Component({
	selector: 'app-dsps-page',
	standalone: true,
	templateUrl: './dsps-page.component.html',
	styleUrl: './dsps-page.component.scss',
})
export class DspsPageComponent implements OnInit {
	private readonly dspsService = inject(DspsService);
	private readonly destroyRef = inject(DestroyRef);

	readonly dsps = signal<Dsp[]>([]);
	readonly loading = signal(true);
	readonly errorMessage = signal('');

	ngOnInit(): void {
		this.load();
	}

	load(): void {
		this.loading.set(true);
		this.errorMessage.set('');
		this.dspsService.getDsps().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: (dsps) => {
				this.dsps.set(dsps);
				this.loading.set(false);
			},
			error: () => {
				this.errorMessage.set('The DSP catalog could not be loaded.');
				this.loading.set(false);
			},
		});
	}
}
