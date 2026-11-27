import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AdminPage } from './pages/admin.page';
import { StatusPage } from './pages/status.page';

const isAdmin = () => /^#\/?admin\b/.test(location.hash);

/** Dos vistas: el tablero público y, en `#/admin`, el panel del catálogo. */
@Component({
  selector: 'app-root',
  imports: [StatusPage, AdminPage],
  template: `
    @if (admin()) {
      <app-admin-page />
    } @else {
      <app-status-page />
    }
  `,
  host: { '(window:hashchange)': 'admin.set(isAdmin())' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly isAdmin = isAdmin;
  protected readonly admin = signal(isAdmin());
}
