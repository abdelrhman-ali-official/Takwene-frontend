import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { NavigationItem } from '../../../core/models/navigation-item.model';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly currentUser = this.auth.currentUser;

  @Input() isOpen = false;
  @Output() closeMenu = new EventEmitter<void>();

  readonly navigationItems: NavigationItem[] = [
    { label: 'Tracks', path: '/tracks', icon: 'tracks' },
    { label: 'Artists', path: '/artists', icon: 'artists' },
    { label: 'DSPs', path: '/dsps', icon: 'dsps' },
  ];

  signOut(): void {
    this.auth.logout();
    this.closeMenu.emit();
    void this.router.navigate(['/login']);
  }

  get userInitials(): string {
    const name = this.currentUser()?.displayName.trim();
    if (!name) {
      return 'T';
    }
    return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  }
}