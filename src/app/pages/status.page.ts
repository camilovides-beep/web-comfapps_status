import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import {
  ago,
  errorMessage,
  formatDateTime,
  formatLatency,
  headline,
  KIND_TEXT,
  sortServices,
  STATE_TEXT,
} from '../core/format';
import type { StatusReport } from '../core/models';
import { StatusApi } from '../core/status.api';
import { HistoryStripComponent } from '../ui/history-strip.component';
import { LogoComponent } from '../ui/logo.component';

/** Cada cuánto se vuelve a leer el estado guardado en la API (las verificaciones las programa el backend). */
const REFRESH_MS = 15_000;

/** Tablero de estado: una tarjeta por aplicación con su frontend y su backend. */
@Component({
  selector: 'app-status-page',
  imports: [LogoComponent, HistoryStripComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="brand-bar"></div>
    <header>
      <app-logo variant="horizontal-color" [height]="46" />
      <div class="head-text">
        <h1>Estado de las aplicaciones</h1>
        @if (report(); as r) {
          <p class="muted">
            Última verificación {{ ago(r.lastRunAt, now()) }} · se repite cada
            {{ r.intervalSeconds }} s
          </p>
        }
      </div>
      <button
        type="button"
        class="btn btn-primary"
        (click)="checkNow()"
        [disabled]="checking() || !report()"
      >
        {{ checking() ? 'Verificando…' : 'Verificar ahora' }}
      </button>
    </header>

    <main>
      @if (error(); as message) {
        <p class="alert" role="alert">{{ message }}</p>
      }

      @if (report(); as r) {
        <section class="overall" [class]="r.summary.overall" aria-live="polite">
          <span class="dot" aria-hidden="true"></span>
          <h2>{{ headline(r.summary) }}</h2>
          <ul>
            <li>
              <b>{{ r.summary.up }}</b> operativas
            </li>
            <li>
              <b>{{ r.summary.degraded }}</b> degradadas
            </li>
            <li>
              <b>{{ r.summary.down }}</b> caídas
            </li>
            @if (r.summary.unknown) {
              <li>
                <b>{{ r.summary.unknown }}</b> sin configurar
              </li>
            }
          </ul>
        </section>

        <div class="filters" role="group" aria-label="Filtro">
          <button type="button" [class.active]="!onlyProblems()" (click)="onlyProblems.set(false)">
            Todas ({{ r.summary.total }})
          </button>
          <button type="button" [class.active]="onlyProblems()" (click)="onlyProblems.set(true)">
            Con problemas ({{ r.summary.down + r.summary.degraded }})
          </button>
        </div>

        @if (!services().length) {
          <p class="empty">Ninguna aplicación tiene problemas en este momento.</p>
        }

        <div class="grid">
          @for (service of services(); track service.id) {
            <article class="card" [class]="service.state">
              <div class="card-head">
                <h3>{{ service.name }}</h3>
                <span class="state" [class]="service.state">
                  {{ service.targets.length ? stateText[service.state] : 'Sin configurar' }}
                </span>
              </div>
              @if (service.description) {
                <p class="desc muted">{{ service.description }}</p>
              }

              @for (target of service.targets; track target.id) {
                <div class="target">
                  <div class="target-head">
                    <span class="dot" [class]="target.state" aria-hidden="true"></span>
                    <strong>{{ kindText[target.kind] }}</strong>
                    <span class="message" [class]="target.state">{{ target.message }}</span>
                  </div>
                  <app-history-strip [history]="target.history" />
                  <dl>
                    <div>
                      <dt>Respuesta</dt>
                      <dd>{{ formatLatency(target.latencyMs) }}</dd>
                    </div>
                    <div>
                      <dt>Disponibilidad</dt>
                      <dd>{{ target.uptime === null ? '—' : target.uptime + ' %' }}</dd>
                    </div>
                    <div>
                      <dt>{{ stateText[target.state] }} desde</dt>
                      <dd [title]="target.since ? formatDateTime(target.since) : ''">
                        {{ ago(target.since, now()) }}
                      </dd>
                    </div>
                  </dl>
                  <a [href]="target.url" target="_blank" rel="noopener noreferrer">{{
                    target.url
                  }}</a>
                </div>
              } @empty {
                <p class="unset muted">
                  No tiene URL en el catálogo (<code>config/services.json</code>).
                </p>
              }
            </article>
          }
        </div>
      } @else if (!error()) {
        <p class="empty">Cargando el estado…</p>
      }
    </main>
  `,
  styles: `
    .brand-bar {
      height: 4px;
      background: var(--cs-gradient);
    }
    header {
      display: flex;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
      padding: 14px 28px;
      background: var(--cs-white);
      box-shadow: var(--cs-shadow-sm);
    }
    .head-text {
      flex: 1 1 260px;
      min-width: 0;
    }
    h1 {
      font-size: 1.35rem;
      line-height: 1.25;
    }
    header p {
      margin: 2px 0 0;
      font-size: 0.85rem;
    }
    main {
      max-width: 1320px;
      margin: 0 auto;
      padding: 24px 28px 64px;
    }
    .alert {
      margin: 0 0 16px;
      padding: 12px 18px;
      border-radius: var(--cs-radius);
      background: var(--app-danger-soft);
      color: var(--app-danger-ink);
      border: 1px solid var(--cs-danger);
    }

    /* ---------- Resumen ---------- */
    .overall {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
      padding: 18px 22px;
      border-radius: var(--cs-radius);
      background: var(--cs-white);
      border: 1px solid var(--cs-gray-200);
      border-left: 8px solid var(--state-unknown);
      box-shadow: var(--cs-shadow-sm);
    }
    .overall.up {
      border-left-color: var(--state-up);
    }
    .overall.degraded {
      border-left-color: var(--state-degraded);
    }
    .overall.down {
      border-left-color: var(--state-down);
    }
    .overall h2 {
      flex: 1 1 180px;
      font-size: 1.3rem;
    }
    .overall ul {
      display: flex;
      gap: 20px;
      flex-wrap: wrap;
      list-style: none;
      margin: 0;
      padding: 0;
      font-size: 0.9rem;
    }
    .overall b {
      font-size: 1.15rem;
      color: var(--cs-navy);
    }
    .dot {
      flex: none;
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--state-unknown);
    }
    .overall .dot {
      width: 18px;
      height: 18px;
    }
    .up > .dot,
    .dot.up {
      background: var(--state-up);
    }
    .degraded > .dot,
    .dot.degraded {
      background: var(--state-degraded);
    }
    .down > .dot,
    .dot.down {
      background: var(--state-down);
    }

    /* ---------- Filtro ---------- */
    .filters {
      display: flex;
      gap: 8px;
      margin: 20px 0 16px;
    }
    .filters button {
      border: 1px solid var(--cs-gray-400);
      background: var(--cs-white);
      color: var(--cs-navy);
      border-radius: var(--cs-radius-pill);
      padding: 6px 16px;
      font-size: 0.88rem;
      cursor: pointer;
    }
    .filters button.active {
      background: var(--cs-navy);
      border-color: var(--cs-navy);
      color: var(--cs-white);
      font-weight: 600;
    }
    .empty {
      padding: 36px 0;
      text-align: center;
      color: var(--cs-gray-600);
    }

    /* ---------- Tarjetas ---------- */
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
      gap: 16px;
      align-items: start;
    }
    .card {
      min-width: 0;
      padding: 18px 20px;
      background: var(--cs-white);
      border: 1px solid var(--cs-gray-200);
      border-top: 4px solid var(--state-unknown);
      border-radius: var(--cs-radius);
      box-shadow: var(--cs-shadow-sm);
    }
    .card.up {
      border-top-color: var(--state-up);
    }
    .card.degraded {
      border-top-color: var(--state-degraded);
    }
    .card.down {
      border-top-color: var(--state-down);
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    h3 {
      font-size: 1.1rem;
      overflow-wrap: anywhere;
    }
    .desc {
      margin: 4px 0 0;
      font-size: 0.85rem;
    }
    .unset {
      margin: 14px 0 0;
      font-size: 0.88rem;
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.8rem;
    }
    .target {
      display: grid;
      gap: 8px;
      margin-top: 14px;
      padding-top: 14px;
      border-top: 1px solid var(--cs-gray-200);
    }
    .target-head {
      display: flex;
      align-items: baseline;
      gap: 8px;
      flex-wrap: wrap;
    }
    .target-head .dot {
      align-self: center;
    }
    .target-head strong {
      color: var(--cs-navy);
    }
    .message {
      flex: 1 1 160px;
      font-size: 0.88rem;
      overflow-wrap: anywhere;
    }
    .message.down {
      color: var(--app-danger-ink);
      font-weight: 500;
    }
    .message.degraded {
      color: var(--app-warning-ink);
      font-weight: 500;
    }
    dl {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin: 0;
    }
    dt {
      font-size: 0.72rem;
      color: var(--cs-gray-600);
    }
    dd {
      margin: 0;
      font-weight: 500;
      font-size: 0.9rem;
    }
    .target a {
      font-size: 0.78rem;
      color: var(--cs-gray-600);
      overflow-wrap: anywhere;
    }
    .target a:hover {
      color: var(--cs-navy);
    }

    @media (max-width: 700px) {
      header {
        padding: 12px 16px;
      }
      main {
        padding: 16px 16px 48px;
      }
      .grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class StatusPage {
  private readonly api = inject(StatusApi);
  private readonly title = inject(Title);

  protected readonly report = signal<StatusReport | null>(null);
  protected readonly error = signal('');
  protected readonly checking = signal(false);
  protected readonly onlyProblems = signal(false);
  /** Reloj para los textos "hace 2 min": se mueve aunque no llegue un informe nuevo. */
  protected readonly now = signal(Date.now());

  protected readonly services = computed(() => {
    const all = sortServices(this.report()?.services ?? []);
    return this.onlyProblems()
      ? all.filter((s) => s.state === 'down' || s.state === 'degraded')
      : all;
  });

  protected readonly stateText = STATE_TEXT;
  protected readonly kindText = KIND_TEXT;
  protected readonly ago = ago;
  protected readonly headline = headline;
  protected readonly formatLatency = formatLatency;
  protected readonly formatDateTime = formatDateTime;

  constructor() {
    void this.refresh();
    const refresh = setInterval(() => void this.refresh(), REFRESH_MS);
    const clock = setInterval(() => this.now.set(Date.now()), 5000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(refresh);
      clearInterval(clock);
    });

    // La pestaña avisa del problema aunque no esté a la vista.
    effect(() => {
      const summary = this.report()?.summary;
      const problems = summary ? summary.down + summary.degraded : 0;
      this.title.setTitle(
        `${problems ? `(${problems}) ` : ''}Estado de las aplicaciones · Comfasucre`,
      );
    });
  }

  private async refresh(): Promise<void> {
    if (this.checking()) return;
    try {
      this.apply(await this.api.status());
    } catch (err) {
      // Se conserva el último informe en pantalla: es mejor un dato viejo marcado que un tablero vacío.
      this.error.set(errorMessage(err));
    }
  }

  protected async checkNow(): Promise<void> {
    this.checking.set(true);
    try {
      this.apply(await this.api.checkNow());
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.checking.set(false);
    }
  }

  private apply(report: StatusReport): void {
    this.report.set(report);
    this.error.set('');
    this.now.set(Date.now());
  }
}
