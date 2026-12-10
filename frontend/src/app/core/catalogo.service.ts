import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Plato {
  id: number;
  nombre: string;
  descripcion?: string | null;
  imagen?: string | null;
  activo: boolean;
  categoria: string;
  precio: number;
  codigo?: string | null;
  porciones?: number | null;
  minutosPreparacion?: number | null;
}

export interface Mesa {
  id: number;
  numero: number;
  estado: string;
  capacidad: number;
  zona?: string | null;
}

export interface CrearMesaRequest {
  numero: number;
  estado: string;
  capacidad: number;
  zona: string;
}

export interface CrearPlatoRequest {
  nombre: string;
  descripcion?: string | null;
  imagen?: string | null;
  activo: boolean;
  categoria: string;
  precio: number;
  codigo?: string | null;
  porciones?: number | null;
  minutosPreparacion?: number | null;
}

export interface InsumoReceta {
  id: number;
  nombre: string;
  unidadMedida?: string | null;
  costoUnitario?: number | null;
}

export interface IngredientePlato {
  id: number;
  cantidadRequerida?: number | null;
  insumo?: InsumoReceta | null;
}

@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  listarPlatosActivos(): Observable<Plato[]> {
    const params = new HttpParams().set('activo', 'true');
    return this.http.get<Plato[]>(`${this.base}/platos`, { params });
  }

  listarPlatos(): Observable<Plato[]> {
    return this.http.get<Plato[]>(`${this.base}/platos`);
  }

  listarIngredientes(platoId: number): Observable<IngredientePlato[]> {
    return this.http.get<IngredientePlato[]>(`${this.base}/ingredientes/plato/${platoId}`);
  }

  listarMesas(): Observable<Mesa[]> {
    return this.http.get<Mesa[]>(`${this.base}/mesas`);
  }

  crearMesa(datos: CrearMesaRequest): Observable<Mesa> {
    return this.http.post<Mesa>(`${this.base}/mesas`, datos);
  }

  crearPlato(datos: CrearPlatoRequest): Observable<Plato> {
    return this.http.post<Plato>(`${this.base}/platos`, datos);
  }
}
