import { ChangeDetectionStrategy, Component } from '@angular/core';
import { StatusPage } from './pages/status.page';

@Component({
  selector: 'app-root',
  imports: [StatusPage],
  template: '<app-status-page />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
