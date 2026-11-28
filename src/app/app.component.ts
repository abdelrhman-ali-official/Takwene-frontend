import { DOCUMENT } from '@angular/common';
import { Component, OnDestroy, OnInit, NgZone, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private pointerMoveListener?: (event: PointerEvent) => void;
  private animationFrame = 0;

  ngOnInit(): void {
    const window = this.document.defaultView;
    if (!window) return;

    this.zone.runOutsideAngular(() => {
      this.pointerMoveListener = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
        if (this.animationFrame) window.cancelAnimationFrame(this.animationFrame);
        this.animationFrame = window.requestAnimationFrame(() => {
          this.document.documentElement.style.setProperty('--pointer-x', `${event.clientX}px`);
          this.document.documentElement.style.setProperty('--pointer-y', `${event.clientY}px`);
        });
      };
      window.addEventListener('pointermove', this.pointerMoveListener, { passive: true });
    });
  }

  ngOnDestroy(): void {
    const window = this.document.defaultView;
    if (window && this.pointerMoveListener) {
      window.removeEventListener('pointermove', this.pointerMoveListener);
      if (this.animationFrame) window.cancelAnimationFrame(this.animationFrame);
    }
  }
}
