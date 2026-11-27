import type {
  CheckState,
  HistoryPoint,
  ServiceStatus,
  StatusReport,
  TargetInput,
  TargetKind,
} from './models';

export const STATE_TEXT: Record<CheckState, string> = {
  up: 'Operativa',
  degraded: 'Degradada',
  down: 'Caída',
  unknown: 'Sin verificar',
};

export const KIND_TEXT: Record<TargetKind, string> = { frontend: 'Frontend', backend: 'Backend' };

/** Las que necesitan atención van primero. */
const ORDER: Record<CheckState, number> = { down: 0, degraded: 1, up: 2, unknown: 3 };

export function sortServices(services: ServiceStatus[]): ServiceStatus[] {
  return [...services].sort(
    (a, b) => ORDER[a.state] - ORDER[b.state] || a.name.localeCompare(b.name, 'es'),
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Titular del tablero: una frase que dice si hay que preocuparse. */
export function headline(summary: StatusReport['summary']): string {
  const { down, degraded, up } = summary;
  if (down && degraded) {
    return `${plural(down, 'aplicación caída', 'aplicaciones caídas')} y ${plural(degraded, 'degradada', 'degradadas')}`;
  }
  if (down) return plural(down, 'aplicación caída', 'aplicaciones caídas');
  if (degraded) return plural(degraded, 'aplicación degradada', 'aplicaciones degradadas');
  if (up) return 'Todas las aplicaciones están operativas';
  return 'Aún no hay verificaciones';
}

export function formatLatency(ms: number | null): string {
  if (ms === null) return '—';
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function ago(iso: string | null, now = Date.now()): string {
  if (!iso) return 'nunca';
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 10) return 'hace un momento';
  if (s < 60) return `hace ${Math.round(s)} s`;
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return `hace ${Math.round(s / 86400)} días`;
}

const timeFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'medium' });
export const formatDateTime = (iso: string) => timeFormat.format(new Date(iso));

export interface StripBar {
  state: CheckState | 'none';
  title: string;
}

/** Las últimas `slots` verificaciones, de la más antigua a la más reciente; los huecos van a la izquierda. */
export function stripBars(history: HistoryPoint[], slots: number): StripBar[] {
  const bars: StripBar[] = history.slice(-slots).map((h) => ({
    state: h.state,
    title: `${formatDateTime(h.at)}: ${STATE_TEXT[h.state]}${h.latencyMs === null ? '' : ` (${formatLatency(h.latencyMs)})`}`,
  }));
  while (bars.length < slots) bars.unshift({ state: 'none', title: '' });
  return bars;
}

/** Mensaje legible de un error de la API (`{ error }`) o de red. */
export function errorMessage(err: unknown): string {
  const e = err as { error?: { error?: string } | string; status?: number; message?: string };
  if (e && typeof e.error === 'object' && e.error?.error) return e.error.error;
  if (e?.status === 0 || e?.status === 502 || e?.status === 504) {
    return 'No hay conexión con el servidor de estado.';
  }
  if (e?.status) return `El servidor de estado respondió ${e.status}.`;
  return e?.message || 'Ocurrió un error inesperado.';
}

/**
 * Arma el destino que se envía al guardar. Vacío = la aplicación no tiene ese destino.
 * Conserva las opciones avanzadas (`expectStatus`, `expectText`) que el formulario no muestra.
 */
export function buildTarget(
  url: string,
  option: 'expectJson' | 'checkAssets',
  checked: boolean,
  previous: TargetInput | null,
): TargetInput | null {
  const clean = url.trim();
  if (!clean) return null;
  const target: TargetInput = { url: clean };
  if (previous?.expectStatus) target.expectStatus = previous.expectStatus;
  if (previous?.expectText) target.expectText = previous.expectText;
  if (!checked) target[option] = false;
  return target;
}
