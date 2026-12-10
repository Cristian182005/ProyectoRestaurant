import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import autoTable from 'jspdf-autotable';
import { jsPDF } from 'jspdf';
import { ReporteVentas, ReporteService } from '../core/reporte.service';
import { SesionService } from '../core/sesion.service';
import { SidebarComponent } from '../shared/sidebar/sidebar.component';

interface HoraVenta {
  label: string;
  hora: string;
  valor: number;
}

interface MetodoPago {
  nombre: string;
  monto: number;
  pct: number;
  color: string;
}

interface FiltrosAplicados {
  desde: string;
  hasta: string;
}

interface KpiItem {
  label: string;
  value: string;
  detail: string;
}

@Component({
  selector: 'app-reportes',
  imports: [SidebarComponent, ReactiveFormsModule],
  templateUrl: './reportes.html',
})
export class Reportes {
  private readonly router = inject(Router);
  private readonly sesion = inject(SesionService);
  private readonly reporteService = inject(ReporteService);

  readonly sidebarOpen = signal(false);
  readonly activeSection = signal('Reportes');
  readonly dateLabel = new Intl.DateTimeFormat('es-PE', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  // Filtros pendientes (se aplican con el botón "Aplicar")
  private readonly rangoValido: ValidatorFn = (
    grupo: AbstractControl
  ): ValidationErrors | null => {
    const desde = grupo.get('desde')?.value as string;
    const hasta = grupo.get('hasta')?.value as string;
    if (!desde || !hasta) {
      return null;
    }
    return desde > hasta ? { rangoInvalido: true } : null;
  };

  readonly formularioFiltros = new FormGroup(
    {
      desde: new FormControl(this.rangoIso(-6), {
        nonNullable: true,
        validators: [Validators.required],
      }),
      hasta: new FormControl(this.rangoIso(0), {
        nonNullable: true,
        validators: [Validators.required],
      }),
    },
    { validators: [this.rangoValido] }
  );

  readonly enviado = signal(false);

  // Filtros que gobiernan los datos mostrados
  readonly aplicado = signal<FiltrosAplicados>({
    desde: this.rangoIso(-6),
    hasta: this.rangoIso(0),
  });

  readonly datos = signal<ReporteVentas | null>(null);
  readonly cargando = signal(false);

  readonly aviso = signal('');
  private avisoTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly meses = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];

  constructor() {
    this.cargar();
  }

  cargar(): void {
    const { desde, hasta } = this.aplicado();
    this.cargando.set(true);
    this.reporteService.reporte(desde, hasta).subscribe({
      next: (dato) => {
        this.datos.set(dato);
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        this.mostrarAviso('No se pudo cargar el reporte. Intenta de nuevo.');
      },
    });
  }

  /** Ventas por hora de la ventana del restaurante (12h a 23h). */
  readonly horas = computed<HoraVenta[]>(() => {
    const porHora = new Map(
      (this.datos()?.ventasPorHora ?? []).map((venta) => [venta.hora, venta.total])
    );
    return Array.from({ length: 12 }, (_, indice) => {
      const hora = 12 + indice;
      return {
        label: `${hora}h`,
        hora: `${String(hora).padStart(2, '0')}:00`,
        valor: Math.round(porHora.get(hora) ?? 0),
      };
    });
  });

  readonly ventasNetas = computed(() => this.datos()?.ventasNetas ?? 0);

  readonly comprobantes = computed(() => this.datos()?.comprobantes ?? 0);

  readonly boletas = computed(() => this.datos()?.boletas ?? 0);

  readonly facturas = computed(() => this.datos()?.facturas ?? 0);

  readonly costoInsumos = computed(() => this.datos()?.costoInsumos ?? 0);

  readonly utilidadBruta = computed(() => this.datos()?.utilidadBruta ?? 0);

  readonly ticketPromedio = computed(() => this.datos()?.ticketPromedio ?? 0);

  readonly pico = computed(() => {
    const horas = this.horas();
    return horas.reduce<HoraVenta>(
      (max, hora) => (hora.valor > max.valor ? hora : max),
      horas[0]
    );
  });

  readonly maxHora = computed(() =>
    this.horas().reduce((max, hora) => Math.max(max, hora.valor), 0)
  );

  readonly margenPct = computed(() =>
    this.ventasNetas() > 0
      ? Math.round((this.utilidadBruta() / this.ventasNetas()) * 1000) / 10
      : 0
  );

  readonly costoPct = computed(() =>
    this.ventasNetas() > 0
      ? Math.round((this.costoInsumos() / this.ventasNetas()) * 1000) / 10
      : 0
  );

  readonly metodos = computed<MetodoPago[]>(() => {
    const ventas = this.ventasNetas();
    const colores = [
      'bg-[#2b211a]',
      'bg-ink-500',
      'bg-[#e0a13c]',
      'bg-terra-600',
      'bg-ok-600',
    ];

    return (this.datos()?.porTipoPago ?? [])
      .filter((metodo) => metodo.total > 0)
      .map((metodo, indice) => ({
        nombre: this.etiquetaPago(metodo.tipoPago),
        monto: metodo.total,
        pct: ventas > 0 ? Math.round((metodo.total / ventas) * 1000) / 10 : 0,
        color: colores[indice % colores.length],
      }));
  });

  readonly topPlatos = computed(() => this.datos()?.topPlatos ?? []);

  readonly kpis = computed<KpiItem[]>(() => [
    {
      label: 'Ventas netas',
      value: this.money(this.ventasNetas()),
      detail:
        this.comprobantes() > 0
          ? `${this.comprobantes()} comprobantes`
          : 'Sin ventas en el rango',
    },
    {
      label: 'Costo de insumos',
      value: this.money(this.costoInsumos()),
      detail: `${this.costoPct().toFixed(1)}% de ventas`,
    },
    {
      label: 'Utilidad bruta',
      value: this.money(this.utilidadBruta()),
      detail: `Margen ${this.margenPct().toFixed(1)}%`,
    },
    {
      label: 'Ticket promedio',
      value: this.money2(this.ticketPromedio()),
      detail: 'Promedio por comprobante',
    },
  ]);

  readonly resumenFecha = computed(() => this.fechaCorta(this.aplicado().hasta));

  mensajeErrorFechas(): string | null {
    if (!this.enviado()) {
      return null;
    }
    const { desde, hasta } = this.formularioFiltros.controls;
    if (desde.hasError('required') || hasta.hasError('required')) {
      return 'Selecciona las fechas Desde y Hasta.';
    }
    if (this.formularioFiltros.hasError('rangoInvalido')) {
      return 'La fecha "Desde" no puede ser posterior a la fecha "Hasta".';
    }
    return null;
  }

  aplicar(): void {
    this.enviado.set(true);
    if (this.formularioFiltros.invalid) {
      this.formularioFiltros.markAllAsTouched();
      return;
    }

    const { desde, hasta } = this.formularioFiltros.getRawValue();
    this.aplicado.set({ desde, hasta });
    this.enviado.set(false);
    this.cargar();
    this.mostrarAviso(
      `Reporte actualizado: del ${this.fechaCorta(desde)} al ${this.fechaCorta(hasta)}.`
    );
  }

  exportarExcel(): void {
    const filtros = this.aplicado();
    const filas = [
      ['REPORTE DE VENTAS - EL HORNERO'],
      ['Desde', filtros.desde],
      ['Hasta', filtros.hasta],
      [],
      ['VENTAS NETAS', this.ventasNetas()],
      ['COSTO DE INSUMOS', this.costoInsumos()],
      ['UTILIDAD BRUTA', this.utilidadBruta()],
      ['COMPROBANTES', this.comprobantes()],
      ['BOLETAS', this.boletas()],
      ['FACTURAS', this.facturas()],
      [],
      ['PLATO', 'UNIDADES', 'VENTA NETA', 'COSTO', 'MARGEN'],
      ...this.topPlatos().map((plato) => [
        plato.nombre,
        plato.unidades,
        plato.venta,
        plato.costo,
        `${plato.margen}%`,
      ]),
    ];

    const csv = filas.map((fila) => fila.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reporte-ventas-el-hornero.csv';
    link.click();
    URL.revokeObjectURL(url);

    this.mostrarAviso(`Exportadas ${this.topPlatos().length} filas a CSV.`);
  }

  exportarPdf(): void {
    const filtros = this.aplicado();
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const ancho = doc.internal.pageSize.getWidth();

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('REPORTE DE VENTAS - EL HORNERO', 40, 48);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Del ${this.fechaCorta(filtros.desde)} al ${this.fechaCorta(filtros.hasta)}`, 40, 66);

    const kpis: [string, string][] = [
      ['Ventas netas', this.money(this.ventasNetas())],
      ['Costo de insumos', this.money(this.costoInsumos())],
      ['Utilidad bruta', this.money(this.utilidadBruta())],
      ['Ticket promedio', this.money2(this.ticketPromedio())],
      ['Comprobantes', String(this.comprobantes())],
      ['Boletas / Facturas', `${this.boletas()} / ${this.facturas()}`],
      ...this.metodos().map(
        (metodo): [string, string] => [`Pago: ${metodo.nombre}`, this.money(metodo.monto)]
      ),
    ];

    let y = 92;
    doc.setDrawColor(231, 224, 213);
    for (const [etiqueta, valor] of kpis) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(etiqueta, 40, y);
      doc.setFont('helvetica', 'bold');
      doc.text(valor, 240, y);
      doc.line(40, y + 6, ancho - 40, y + 6);
      y += 24;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Top platos vendidos', 40, y + 10);

    autoTable(doc, {
      startY: y + 20,
      margin: { left: 40, right: 40 },
      head: [['#', 'Plato', 'Unidades', 'Venta neta', 'Costo', 'Margen']],
      body: this.topPlatos().map((plato, indice) => [
        this.indexPlato(indice),
        plato.nombre,
        String(plato.unidades),
        this.money(plato.venta),
        this.money(plato.costo),
        `${plato.margen}%`,
      ]),
      styles: { fontSize: 9, cellPadding: 5 },
      headStyles: { fillColor: [184, 83, 39], textColor: [255, 253, 249] },
      alternateRowStyles: { fillColor: [247, 244, 239] },
    });

    doc.save('reporte-ventas-el-hornero.pdf');
    this.mostrarAviso('PDF generado correctamente.');
  }

  money(value: number): string {
    const entero = Math.round(value).toString();
    return `S/ ${entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  }

  money2(value: number): string {
    const [entero, decimal] = value.toFixed(2).split('.');
    return `S/ ${entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimal}`;
  }

  montoMetodo(metodo: MetodoPago): string {
    return this.money(metodo.monto);
  }

  indexPlato(i: number): string {
    return String(i + 1).padStart(2, '0');
  }

  /** Altura (%) de la barra de una hora dentro del gráfico. */
  altBarras(valor: number): number {
    const max = this.maxHora();
    if (max <= 0) {
      return 4;
    }
    return Math.max(4, (valor / max) * 100);
  }

  toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  onLogout(): void {
    this.sesion.cerrarSesion();
    void this.router.navigate(['/']);
  }

  ngOnDestroy(): void {
    if (this.avisoTimer) {
      clearTimeout(this.avisoTimer);
      this.avisoTimer = null;
    }
  }

  private etiquetaPago(tipoPago: string): string {
    const etiquetas: Record<string, string> = {
      EFECTIVO: 'Efectivo',
      TARJETA: 'Tarjeta',
      YAPE: 'Yape',
      PLIN: 'Plin',
      TRANSFERENCIA: 'Transferencia',
    };
    return etiquetas[tipoPago] ?? tipoPago;
  }

  /** Fecha local en formato ISO (yyyy-MM-dd) desplazada respecto a hoy. */
  private rangoIso(dias: number): string {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + dias);
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  }

  private fechaCorta(iso: string): string {
    const partes = iso.split('-');
    if (partes.length !== 3) {
      return iso;
    }
    const [anio, mes, dia] = partes;
    const mesIdx = Number(mes) - 1;
    const mesTxt = this.meses[mesIdx] ?? mes;
    return `${dia} ${mesTxt} ${anio}`;
  }

  private mostrarAviso(mensaje: string): void {
    this.aviso.set(mensaje);
    if (this.avisoTimer) {
      clearTimeout(this.avisoTimer);
    }
    this.avisoTimer = setTimeout(() => this.aviso.set(''), 3200);
  }
}
