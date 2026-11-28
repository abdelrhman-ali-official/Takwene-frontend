import { UpperCasePipe } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { PageTitleService } from '../../../core/services/page-title.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, UpperCasePipe],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent implements OnChanges {
  readonly currentUser = inject(AuthService).currentUser;

  @Input() title = 'Tracks';
  @Input() menuOpen = false;
  @Output() menuToggle = new EventEmitter<void>();

  constructor(private readonly pageTitle: PageTitleService) {}

  ngOnChanges(): void {
    this.pageTitle.setTitle(this.title);
  }

  get userInitials(): string {
    const name = this.currentUser()?.displayName.trim();
    if (!name) {
      return 'T';
    }
    return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  }
}