/// <reference types="jasmine" />

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { ArtistsService } from '../tracks/data/artists.service';
import { Artist } from '../tracks/data/tracks.models';
import { ArtistsPageComponent } from './artists-page.component';

describe('ArtistsPageComponent', () => {
	let fixture: ComponentFixture<ArtistsPageComponent>;
	let artistsService: jasmine.SpyObj<ArtistsService>;

	beforeEach(async () => {
		artistsService = jasmine.createSpyObj<ArtistsService>('ArtistsService', ['getArtists']);
		artistsService.getArtists.and.returnValue(of(sampleArtists()));

		await TestBed.configureTestingModule({
			imports: [ArtistsPageComponent],
			providers: [
				provideRouter([]),
				{ provide: ArtistsService, useValue: artistsService },
			],
		}).compileComponents();

		fixture = TestBed.createComponent(ArtistsPageComponent);
		fixture.detectChanges();
	});

	it('filters artists by name without matching case', () => {
		fixture.componentInstance.searchArtists({ target: { value: 'MINA' } } as unknown as Event);
		expect(fixture.componentInstance.filteredArtists().map((artist) => artist.id)).toEqual([2]);
		fixture.detectChanges();
		expect(fixture.nativeElement.textContent).toContain('Mina Sol');
		expect(fixture.nativeElement.textContent).not.toContain('Noura Vale');
	});

	it('searches and selects a country with its flag while keeping the API value plain', () => {
		const component = fixture.componentInstance;
		component.openCreate();
		component.searchCountries({ target: { value: 'egy' } } as unknown as Event);
		const egypt = component.filteredCountries().find((country) => country.name === 'Egypt');

		expect(egypt).toBeDefined();
		component.selectCountry(egypt!);
		expect(component.form.controls.country.value).toBe('Egypt');
		expect(component.countrySearch()).toBe(`${egypt!.flag} Egypt`);
		expect(component.filteredCountries().map((country) => country.name)).toContain('Egypt');
	});
});

function sampleArtists(): Artist[] {
	return [
		{ id: 1, name: 'Noura Vale', email: 'noura@example.test', country: 'Egypt' },
		{ id: 2, name: 'Mina Sol', email: 'mina@example.test', country: 'Egypt' },
	];
}
