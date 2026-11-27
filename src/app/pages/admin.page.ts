import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { AdminApi } from '../core/admin.api';
import { buildTarget, errorMessage } from '../core/format';
import type { CatalogEntry, Session } from '../core/models';
import { LogoComponent } from '../ui/logo.component';

/** Formulario abierto: `entry` es null al agregar una aplicación nueva. */
interface Editing {
  entry: CatalogEntry | null;
}

/** Panel del administrador: ingreso y catálogo de aplicaciones vigiladas. */
@Component({
  selector: 'app-admin-page',
  imports: [LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="brand-bar"></div>
    <header>
      <app-logo variant="horizontal-color" [height]="46" />
      <div class="head-text">
        <h1>Administrar aplicaciones</h1>
        <p class="muted">Qué aplicaciones se vigilan y en qué direcciones.</p>
      </div>
      <a class="btn" href="#/">Ver tablero</a>
      @if (session()?.user) {
        <button type="button" class="btn" (click)="logout()">Cerrar sesión</button>
      }
    </header>

    <main>
      @if (error(); as message) {
        <p class="alert" role="alert">{{ message }}</p>
      }
      @if (notice(); as message) {
        <p class="notice" role="status">{{ message }}</p>
      }

      @if (session(); as s) {
        @if (!s.enabled) {
          <section class="panel narrow">
            <h2>Panel deshabilitado</h2>
            <p>
              El servidor no tiene contraseña de administrador. Define la variable
              <code>ADMIN_PASSWORD</code> en el backend y reinícialo.
            </p>
          </section>
        } @else if (!s.user) {
          <form class="panel narrow" (submit)="login($event)">
            <h2>Ingresar</h2>
            <label>Usuario<input name="user" autocomplete="username" required /></label>
            <label>
              Contraseña
              <input name="password" type="password" autocomplete="current-password" required />
            </label>
            <button class="btn btn-primary" type="submit" [disabled]="busy()">
              {{ busy() ? 'Entrando…' : 'Entrar' }}
            </button>
          </form>
        } @else if (editing(); as e) {
          <form class="panel" (submit)="save($event, e)">
            <h2>{{ e.entry ? 'Editar ' + e.entry.name : 'Agregar aplicación' }}</h2>

            <label>
              Nombre
              <input name="name" required maxlength="80" [value]="e.entry?.name ?? ''" />
            </label>
            <label>
              <span>Descripción <span class="muted">(opcional)</span></span>
              <input name="description" maxlength="200" [value]="e.entry?.description ?? ''" />
            </label>

            <fieldset>
              <legend>Frontend</legend>
              <label>
                Dirección de la página
                <input
                  name="frontend"
                  type="url"
                  maxlength="500"
                  placeholder="https://app.comfasucre.co"
                  [value]="e.entry?.frontend?.url ?? ''"
                />
              </label>
              <label class="check">
                <input
                  name="checkAssets"
                  type="checkbox"
                  [checked]="e.entry?.frontend?.checkAssets !== false"
                />
                Comprobar también que cargue su script principal
              </label>
            </fieldset>

            <fieldset>
              <legend>Backend</legend>
              <label>
                Dirección del endpoint de salud
                <input
                  name="backend"
                  type="url"
                  maxlength="500"
                  placeholder="https://app.comfasucre.co/api/health"
                  [value]="e.entry?.backend?.url ?? ''"
                />
              </label>
              <label class="check">
                <input
                  name="expectJson"
                  type="checkbox"
                  [checked]="e.entry?.backend?.expectJson !== false"
                />
                La respuesta debe ser JSON
              </label>
              <p class="hint muted">
                Si la API no tiene <code>/health</code>, sirve cualquier ruta pública que responda
                200.
              </p>
            </fieldset>

            <p class="hint muted">
              Deja vacía la dirección que no aplique. Si cambias una dirección, su historial empieza
              de cero.
            </p>
            <div class="actions">
              <button class="btn btn-primary" type="submit" [disabled]="busy()">
                {{ busy() ? 'Guardando…' : 'Guardar' }}
              </button>
              <button class="btn" type="button" (click)="editing.set(null)" [disabled]="busy()">
                Cancelar
              </button>
            </div>
          </form>
        } @else {
          <div class="toolbar">
            <h2>{{ entries().length }} aplicaciones</h2>
            <button type="button" class="btn btn-primary" (click)="open(null)">
              Agregar aplicación
            </button>
          </div>
          <ul class="list">
            @for (entry of entries(); track entry.id) {
              <li class="panel">
                <div class="info">
                  <h3>{{ entry.name }}</h3>
                  @if (entry.description) {
                    <p class="muted">{{ entry.description }}</p>
                  }
                  <dl>
                    <dt>Frontend</dt>
                    <dd>{{ entry.frontend?.url ?? 'Sin dirección' }}</dd>
                    <dt>Backend</dt>
                    <dd>{{ entry.backend?.url ?? 'Sin dirección' }}</dd>
                  </dl>
                </div>
                <div class="actions">
                  @if (confirming() === entry.id) {
                    <span>¿Quitar y borrar su historial?</span>
                    <button
                      type="button"
                      class="btn btn-danger"
                      (click)="remove(entry)"
                      [disabled]="busy()"
                    >
                      Sí, quitar
                    </button>
                    <button type="button" class="btn" (click)="confirming.set('')">No</button>
                  } @else {
                    <button type="button" class="btn" (click)="open(entry)">Editar</button>
                    <button type="button" class="btn" (click)="confirming.set(entry.id)">
                      Quitar
                    </button>
                  }
                </div>
              </li>
            } @empty {
              <li class="empty">Aún no hay aplicaciones. Agrega la primera.</li>
            }
          </ul>
        }
      } @else if (!error()) {
        <p class="empty">Cargando…</p>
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
      gap: 12px 20px;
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
      max-width: 900px;
      margin: 0 auto;
      padding: 24px 28px 64px;
    }
    h2 {
      font-size: 1.15rem;
    }
    h3 {
      font-size: 1.05rem;
      overflow-wrap: anywhere;
    }
    .alert,
    .notice {
      margin: 0 0 16px;
      padding: 12px 18px;
      border-radius: var(--cs-radius);
      border: 1px solid var(--cs-danger);
      background: var(--app-danger-soft);
      color: var(--app-danger-ink);
    }
    .notice {
      border-color: var(--cs-green);
      background: var(--cs-green-100);
      color: var(--app-ok-ink);
    }
    .panel {
      padding: 20px 22px;
      background: var(--cs-white);
      border: 1px solid var(--cs-gray-200);
      border-radius: var(--cs-radius);
      box-shadow: var(--cs-shadow-sm);
    }
    .narrow {
      max-width: 400px;
      margin: 32px auto 0;
    }
    form {
      display: grid;
      gap: 14px;
    }
    label {
      display: grid;
      gap: 4px;
      font-size: 0.88rem;
      font-weight: 500;
      color: var(--cs-navy);
    }
    input:not([type='checkbox']) {
      width: 100%;
      min-width: 0;
      padding: 9px 12px;
      border: 1px solid var(--cs-gray-400);
      border-radius: 8px;
      background: var(--cs-white);
      color: var(--cs-gray-700);
      font: inherit;
    }
    input[type='checkbox'] {
      width: 17px;
      height: 17px;
      accent-color: var(--cs-navy);
    }
    .check {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 400;
      color: var(--cs-gray-700);
    }
    fieldset {
      display: grid;
      gap: 10px;
      margin: 0;
      padding: 12px 16px 14px;
      border: 1px solid var(--cs-gray-200);
      border-radius: var(--cs-radius);
    }
    legend {
      padding: 0 6px;
      font-weight: 600;
      color: var(--cs-navy);
    }
    .hint {
      margin: 0;
      font-size: 0.82rem;
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.85em;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .btn-danger {
      background: var(--cs-danger);
      border-color: var(--cs-danger);
      color: var(--cs-white);
      font-weight: 600;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .list {
      display: grid;
      gap: 12px;
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .list .panel {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px 20px;
      flex-wrap: wrap;
    }
    .info {
      flex: 1 1 320px;
      min-width: 0;
    }
    .info p {
      margin: 2px 0 0;
      font-size: 0.85rem;
    }
    dl {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 2px 12px;
      margin: 8px 0 0;
      font-size: 0.82rem;
    }
    dt {
      color: var(--cs-gray-600);
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .list .actions {
      font-size: 0.88rem;
    }
    .empty {
      padding: 36px 0;
      text-align: center;
      color: var(--cs-gray-600);
    }
    @media (max-width: 700px) {
      header {
        padding: 12px 16px;
      }
      main {
        padding: 16px 16px 48px;
      }
    }
  `,
})
export class AdminPage {
  private readonly api = inject(AdminApi);

  protected readonly session = signal<Session | null>(null);
  protected readonly entries = signal<CatalogEntry[]>([]);
  protected readonly editing = signal<Editing | null>(null);
  /** Id de la aplicación cuyo "Quitar" espera confirmación. */
  protected readonly confirming = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  constructor() {
    inject(Title).setTitle('Administrar · Estado de las aplicaciones · Comfasucre');
    void this.run(async () => {
      const session = await this.api.session();
      this.session.set(session);
      if (session.user) await this.load();
    });
  }

  protected login(event: Event): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    return this.run(async () => {
      this.session.set(
        await this.api.login(String(data.get('user') ?? ''), String(data.get('password') ?? '')),
      );
      await this.load();
    });
  }

  protected logout(): Promise<void> {
    return this.run(async () => {
      this.session.set(await this.api.logout());
      this.entries.set([]);
      this.editing.set(null);
    });
  }

  protected open(entry: CatalogEntry | null): void {
    this.confirming.set('');
    this.notice.set('');
    this.error.set('');
    this.editing.set({ entry });
  }

  protected save(event: Event, editing: Editing): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const text = (name: string) => String(data.get(name) ?? '').trim();
    const previous = editing.entry;
    return this.run(async () => {
      const saved = await this.api.save(
        {
          name: text('name'),
          description: text('description'),
          frontend: buildTarget(
            text('frontend'),
            'checkAssets',
            data.has('checkAssets'),
            previous?.frontend ?? null,
          ),
          backend: buildTarget(
            text('backend'),
            'expectJson',
            data.has('expectJson'),
            previous?.backend ?? null,
          ),
        },
        previous?.id,
      );
      this.editing.set(null);
      await this.load();
      this.notice.set(
        saved.frontend || saved.backend
          ? `${saved.name} quedó guardada. Su primera verificación aparece en el tablero en unos segundos.`
          : `${saved.name} quedó guardada sin direcciones: aparecerá como "Sin configurar".`,
      );
    });
  }

  protected remove(entry: CatalogEntry): Promise<void> {
    return this.run(async () => {
      await this.api.remove(entry.id);
      this.confirming.set('');
      await this.load();
      this.notice.set(`${entry.name} ya no se vigila.`);
    });
  }

  private async load(): Promise<void> {
    this.entries.set(await this.api.list());
  }

  /** Ejecuta una acción mostrando el error si falla. Un 401 significa que la sesión venció: se vuelve al ingreso. */
  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await action();
    } catch (err) {
      const current = this.session();
      if ((err as { status?: number })?.status === 401 && current?.user) {
        this.session.set({ ...current, user: null });
        this.editing.set(null);
      }
      this.error.set(errorMessage(err));
    } finally {
      this.busy.set(false);
    }
  }
}
