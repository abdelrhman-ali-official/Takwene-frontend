import { Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';

@Injectable({ providedIn: 'root' })
export class PageTitleService {
  constructor(private readonly documentTitle: Title) {}

  setTitle(section: string): void {
    this.documentTitle.setTitle(`${section} | Takwene`);
  }
}