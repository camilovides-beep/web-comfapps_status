import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { stripBars } from '../core/format';
import type { HistoryPoint } from '../core/models';

/** Tira de las últimas verificaciones: una barra por verificación, la más reciente a la derecha. */
@Component({
  selector: 'app-history-strip',
  template: `
    @for (bar of bars(); track $index) {
      <i [class]="bar.state" [title]="bar.title"></i>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', '[attr.aria-label]': 'label()' },
  styles: `
    :host {
      display: flex;
      gap: 2px;
      height: 22px;
      min-width: 0;
    }
    i {
      flex: 1 1 0;
      min-width: 2px;
      max-width: 8px;
      border-radius: 2px;
      background: var(--state-unknown);
    }
    i.none {
      background: var(--cs-gray-200);
    }
    i.up {
      background: var(--state-up);
    }
    i.degraded {
      background: var(--state-degraded);
    }
    i.down {
      background: var(--state-down);
    }
  `,
})
export class HistoryStripComponent {
  readonly history = input.required<HistoryPoint[]>();
  readonly slots = input(40);
  protected readonly bars = computed(() => stripBars(this.history(), this.slots()));
  protected readonly label = computed(() => {
    const shown = this.history().slice(-this.slots());
    const failed = shown.filter((h) => h.state === 'down').length;
    return `Últimas ${shown.length} verificaciones: ${failed} sin respuesta`;
  });
}
