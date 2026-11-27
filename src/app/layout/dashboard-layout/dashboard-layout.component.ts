import { Component, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

import { HeaderComponent } from '../../shared/components/header/header.component';
import { SidebarComponent } from '../../shared/components/sidebar/sidebar.component';

@Component({
  selector: 'app-dashboard-layout',
  standalone: true,
  imports: [HeaderComponent, RouterOutlet, SidebarComponent],
  templateUrl: './dashboard-layout.component.html',
  styleUrl: './dashboard-layout.component.scss',
})
export class DashboardLayoutComponent {
  readonly menuOpen = signal(false);

  constructor(private readonly router: Router) {}

  get sectionTitle(): string {
    if (this.router.url.startsWith('/artists')) {
      return 'Artists';
    }
    if (this.router.url.startsWith('/tracks')) {
      return 'Tracks';
    }
    return 'Dashboard';
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }
}