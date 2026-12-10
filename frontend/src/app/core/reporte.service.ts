import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface VentaHora {
  hora: number;
  total: number;
}

export interface VentaMetodo {
  tipoPago: string;
  total: number;
  comprobantes: number;
}

export interface PlatoVendido {
  id: number;
  nombre: string;
  unidades: number;
  venta: number;
  costo: number;
  margen: number;
}

export interface ReporteVentas {
  desde: string;
  hasta: string;
  ventasNetas: number;
  comprobantes: number;
  ticketPromedio: number;
  costoInsumos: number;
  utilidadBruta: number;
  boletas: number;
  facturas: number;
  ventasPorHora: VentaHora[];
  porTipoPago: VentaMetodo[];
  topPlatos: PlatoVendido[];
}

@Injectable({ providedIn: 'root' })
export class ReporteService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  reporte(desde: string, hasta: string): Observable<ReporteVentas> {
    const params = new HttpParams().set('desde', desde).set('hasta', hasta);
    return this.http.get<ReporteVentas>(`${this.base}/comprobantes/reporte`, { params });
  }
}
