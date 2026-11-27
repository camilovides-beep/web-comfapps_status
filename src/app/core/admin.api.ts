import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { CatalogEntry, Session } from './models';

/** Ingreso del administrador y catálogo de aplicaciones vigiladas. La sesión viaja en una cookie HttpOnly. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  session(): Promise<Session> {
    return firstValueFrom(this.http.get<Session>('/api/session'));
  }

  login(user: string, password: string): Promise<Session> {
    return firstValueFrom(this.http.post<Session>('/api/login', { user, password }));
  }

  logout(): Promise<Session> {
    return firstValueFrom(this.http.post<Session>('/api/logout', {}));
  }

  list(): Promise<CatalogEntry[]> {
    return firstValueFrom(this.http.get<CatalogEntry[]>('/api/admin/services'));
  }

  /** Sin `id`: crea (el servidor lo deriva del nombre). Con `id`: edita. */
  save(entry: Omit<CatalogEntry, 'id'>, id?: string): Promise<CatalogEntry> {
    return firstValueFrom(
      id
        ? this.http.put<CatalogEntry>(`/api/admin/services/${encodeURIComponent(id)}`, entry)
        : this.http.post<CatalogEntry>('/api/admin/services', entry),
    );
  }

  remove(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`/api/admin/services/${encodeURIComponent(id)}`));
  }
}
