import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { StatusReport } from './models';

/** Cliente de la API. Las rutas son relativas: el front y la API comparten origen (nginx hace de proxy). */
@Injectable({ providedIn: 'root' })
export class StatusApi {
  private readonly http = inject(HttpClient);

  /** Último estado guardado. No dispara verificaciones. */
  status(): Promise<StatusReport> {
    return firstValueFrom(this.http.get<StatusReport>('/api/status'));
  }

  /** Verifica todo ahora y devuelve el resultado. */
  checkNow(): Promise<StatusReport> {
    return firstValueFrom(this.http.post<StatusReport>('/api/status/check', {}));
  }
}
