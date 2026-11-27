/** Mismos tipos que entrega la API (app-comfapp_status, GET /api/status). */
export type CheckState = 'up' | 'degraded' | 'down' | 'unknown';
export type TargetKind = 'backend' | 'frontend';

export interface HistoryPoint {
  at: string;
  state: CheckState;
  latencyMs: number | null;
}

export interface TargetStatus {
  id: string;
  kind: TargetKind;
  url: string;
  state: CheckState;
  httpStatus: number | null;
  latencyMs: number | null;
  message: string;
  checkedAt: string | null;
  since: string | null;
  uptime: number | null;
  history: HistoryPoint[];
}

export interface ServiceStatus {
  id: string;
  name: string;
  description: string;
  state: CheckState;
  targets: TargetStatus[];
}

export interface StatusReport {
  generatedAt: string;
  lastRunAt: string | null;
  nextRunAt: string | null;
  intervalSeconds: number;
  running: boolean;
  summary: {
    overall: CheckState;
    total: number;
    up: number;
    degraded: number;
    down: number;
    unknown: number;
  };
  services: ServiceStatus[];
}

/** Un destino tal como se guarda en el catálogo (panel de administración). */
export interface TargetInput {
  url: string;
  expectStatus?: number[];
  expectText?: string;
  /** Backend: exigir JSON. Si falta, sí. */
  expectJson?: boolean;
  /** Frontend: comprobar también el script principal. Si falta, sí. */
  checkAssets?: boolean;
}

export interface CatalogEntry {
  id: string;
  name: string;
  description: string;
  frontend: TargetInput | null;
  backend: TargetInput | null;
}

export interface Session {
  /** false: el servidor no tiene ADMIN_PASSWORD y el panel está deshabilitado. */
  enabled: boolean;
  user: string | null;
}
