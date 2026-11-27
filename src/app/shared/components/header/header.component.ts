import { UpperCasePipe } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { PageTitleService } from '../../../core/services/page-title.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, UpperCasePipe],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent implements OnChanges {
  @Input() title = 'Tracks';
  @Input() menuOpen = false;
  @Output() menuToggle = new EventEmitter<void>();

  constructor(private readonly pageTitle: PageTitleService) {}

  ngOnChanges(): void {
    this.pageTitle.setTitle(this.title);
  }
}