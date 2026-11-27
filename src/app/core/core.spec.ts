import {
  ago,
  buildTarget,
  errorMessage,
  formatLatency,
  headline,
  sortServices,
  stripBars,
} from './format';
import type { ServiceStatus } from './models';

const summary = (over: Partial<Record<'up' | 'degraded' | 'down' | 'unknown', number>>) => ({
  overall: 'up' as const,
  total: 0,
  up: 0,
  degraded: 0,
  down: 0,
  unknown: 0,
  ...over,
});

describe('format', () => {
  it('headline resume lo que necesita atención', () => {
    expect(headline(summary({ up: 5 }))).toBe('Todas las aplicaciones están operativas');
    expect(headline(summary({ up: 5, down: 1 }))).toBe('1 aplicación caída');
    expect(headline(summary({ down: 2, degraded: 1 }))).toBe('2 aplicaciones caídas y 1 degradada');
    expect(headline(summary({ degraded: 3 }))).toBe('3 aplicaciones degradadas');
    expect(headline(summary({ unknown: 2 }))).toBe('Aún no hay verificaciones');
  });

  it('sortServices pone primero las caídas', () => {
    const s = (name: string, state: ServiceStatus['state']): ServiceStatus => ({
      id: name,
      name,
      description: '',
      state,
      targets: [],
    });
    const sorted = sortServices([s('b', 'up'), s('z', 'down'), s('a', 'up'), s('c', 'degraded')]);
    expect(sorted.map((x) => x.name)).toEqual(['z', 'c', 'a', 'b']);
  });

  it('formatLatency y ago', () => {
    expect(formatLatency(null)).toBe('—');
    expect(formatLatency(340)).toBe('340 ms');
    expect(formatLatency(2340)).toBe('2.3 s');
    const now = Date.parse('2026-11-27T12:00:00Z');
    expect(ago('2026-11-27T11:59:30Z', now)).toBe('hace 30 s');
    expect(ago('2026-11-27T11:15:00Z', now)).toBe('hace 45 min');
    expect(ago(null, now)).toBe('nunca');
  });

  it('stripBars rellena los huecos a la izquierda', () => {
    const bars = stripBars([{ at: '2026-11-27T12:00:00Z', state: 'down', latencyMs: null }], 3);
    expect(bars.map((b) => b.state)).toEqual(['none', 'none', 'down']);
    expect(bars[2].title).toContain('Caída');
  });

  it('errorMessage', () => {
    expect(errorMessage({ status: 429, error: { error: 'Espera 5 s' } })).toBe('Espera 5 s');
    expect(errorMessage({ status: 0 })).toBe('No hay conexión con el servidor de estado.');
  });

  it('buildTarget: vacío es sin destino; conserva las opciones avanzadas', () => {
    expect(buildTarget('  ', 'expectJson', true, null)).toBeNull();
    expect(buildTarget(' https://a.test/h ', 'expectJson', true, null)).toEqual({
      url: 'https://a.test/h',
    });
    expect(
      buildTarget('https://a.test', 'checkAssets', false, {
        url: 'https://viejo.test',
        expectStatus: [200],
        expectText: 'ok',
      }),
    ).toEqual({ url: 'https://a.test', expectStatus: [200], expectText: 'ok', checkAssets: false });
  });
});
