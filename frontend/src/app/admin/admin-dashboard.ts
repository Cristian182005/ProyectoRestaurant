import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { CajaService, Comprobante, ResumenVentas, fechaISO } from '../core/caja.service';
import { CatalogoService, Mesa } from '../core/catalogo.service';
import { InventarioService, InsumoBackend } from '../core/inventario.service';
import { Pedido, PedidoService } from '../core/pedido.service';
import { SesionService } from '../core/sesion.service';
import { SidebarComponent } from '../shared/sidebar/sidebar.component';

interface KpiCard {
  label: string;
  value: string;
  detail: string;
  tone: 'terracotta' | 'blue' | 'green';
  icon: string[];
}

interface HourBar {
  label: string;
  height: number;
  peak?: boolean;
  tag?: string;
}

interface PaymentMethod {
  label: string;
  amount: string;
  value: number;
  color: string;
}

interface TopDish {
  name: string;
  portions: number;
  amount: string;
}

interface StockAlert {
  name: string;
  minimum: string;
  current: string;
}

const ICONOS = {
  ventas: ['M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M3 10h18'],
  pedidos: [
    'M9 4H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2',
    'M9 4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1H9z',
    'M9 12h6',
    'M9 16h4',
  ],
  mesas: ['M4 18h16', 'M6 18c0-4.4 2.7-8 6-8s6 3.6 6 8', 'M12 6v4'],
  ticket: ['M22 7l-8.5 8.5-5-5L2 17', 'M16 7h6v6'],
} as const;

const COLORES_PAGO: Record<string, { label: string; color: string }> = {
  TARJETA: { label: 'Tarjeta', color: '#b85327' },
  EFECTIVO: { label: 'Efectivo', color: '#2b2018' },
  YAPE: { label: 'Yape / Plin', color: '#e0a94e' },
  PLIN: { label: 'Yape / Plin', color: '#e0a94e' },
  TRANSFERENCIA: { label: 'Transferencia', color: '#8a6d5c' },
};

@Component({
  selector: 'app-admin-dashboard',
  imports: [SidebarComponent],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.css',
})
export class AdminDashboard {
  private readonly router = inject(Router);
  private readonly sesion = inject(SesionService);
  private readonly cajaService = inject(CajaService);
  private readonly pedidoService = inject(PedidoService);
  private readonly catalogoService = inject(CatalogoService);
  private readonly inventarioService = inject(InventarioService);

  readonly sidebarOpen = signal(false);
  readonly activeSection = signal('Dashboard');
  readonly cargando = signal(true);

  readonly dateLabel = new Intl.DateTimeFormat('es-PE', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  readonly fechaCorta = new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  readonly subtituloTopbar = `Turno ${this.turnoDeAhora()} · Actualizado ${new Intl.DateTimeFormat('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date())}`;

  readonly kpis = signal<KpiCard[]>([]);
  readonly hourBars = signal<HourBar[]>([]);
  readonly payments = signal<PaymentMethod[]>([]);
  readonly topDishes = signal<TopDish[]>([]);
  readonly stockAlerts = signal<StockAlert[]>([]);
  readonly totalVentasLabel = signal('S/ 0');
  readonly topShare = signal(0);
  readonly donutGradient = signal('conic-gradient(#e6dfd5 0% 100%)');
  readonly porcionesTotales = signal(0);
  readonly alertasCriticas = signal(0);

  constructor() {
    this.cargarDatos();
  }

  get puedeVerComprobantes(): boolean {
    const rol = this.sesion.rol() ?? '';
    return rol === 'ADMINISTRADOR' || rol === 'CAJERO';
  }

  get puedeVerMesas(): boolean {
    const rol = this.sesion.rol() ?? '';
    return rol === 'ADMINISTRADOR' || rol === 'MOZO';
  }

  get puedeVerInsumos(): boolean {
    return this.sesion.rol() === 'ADMINISTRADOR';
  }

  get maxPortions(): number {
    return this.topDishes().reduce((max, dish) => Math.max(max, dish.portions), 0);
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

  indexLabel(position: number): string {
    return String(position).padStart(2, '0');
  }

  dishBarWidth(portions: number): number {
    if (this.maxPortions === 0) {
      return 0;
    }
    return Math.round((portions / this.maxPortions) * 62);
  }

  private cargarDatos(): void {
    const hoy = fechaISO(new Date());
    const ayer = fechaISO(new Date(Date.now() - 86_400_000));
    const comprobantesPermitidos = this.puedeVerComprobantes;

    forkJoin({
      pedidos: this.pedidoService.listar().pipe(catchError(() => of([] as Pedido[]))),
      resumen: comprobantesPermitidos
        ? this.cajaService.resumen(hoy, hoy).pipe(catchError(() => of(null)))
        : of(null),
      resumenAyer: comprobantesPermitidos
        ? this.cajaService.resumen(ayer, ayer).pipe(catchError(() => of(null)))
        : of(null),
      comprobantes: comprobantesPermitidos
        ? this.cajaService.listar(hoy, hoy).pipe(catchError(() => of([] as Comprobante[])))
        : of([] as Comprobante[]),
      mesas: this.puedeVerMesas
        ? this.catalogoService.listarMesas().pipe(catchError(() => of([] as Mesa[])))
        : of([] as Mesa[]),
      stockBajo: this.puedeVerInsumos
        ? this.inventarioService.listarStockBajo().pipe(catchError(() => of([] as InsumoBackend[])))
        : of([] as InsumoBackend[]),
    }).subscribe((datos) => {
      this.procesar(datos);
      this.cargando.set(false);
    });
  }

  private procesar(datos: {
    pedidos: Pedido[];
    resumen: ResumenVentas | null;
    resumenAyer: ResumenVentas | null;
    comprobantes: Comprobante[];
    mesas: Mesa[];
    stockBajo: InsumoBackend[];
  }): void {
    const resumen = datos.resumen ?? {
      desde: '',
      hasta: '',
      cantidadComprobantes: 0,
      totalVentas: 0,
      totalIgv: 0,
      promedioTicket: 0,
    };

    this.kpis.set(this.construirKpis(datos.pedidos, datos.mesas, resumen, datos.resumenAyer));
    this.hourBars.set(this.construirBarras(datos.comprobantes));

    const pagos = this.construirPagos(datos.comprobantes);
    this.payments.set(pagos);
    const totalPagos = pagos.reduce((sum, metodo) => sum + metodo.value, 0);
    this.totalVentasLabel.set(this.money(resumen.totalVentas, 0));
    this.topShare.set(totalPagos > 0 ? Math.round((pagos[0].value / totalPagos) * 100) : 0);
    this.donutGradient.set(totalPagos > 0 ? this.buildDonutGradient(pagos, totalPagos) : 'conic-gradient(#e6dfd5 0% 100%)');

    const platos = this.construirPlatos(datos.pedidos);
    this.topDishes.set(platos.lista);
    this.porcionesTotales.set(platos.porciones);

    this.stockAlerts.set(this.construirAlertas(datos.stockBajo));
    this.alertasCriticas.set(datos.stockBajo.length);
  }

  private construirKpis(
    pedidos: Pedido[],
    mesas: Mesa[],
    resumen: ResumenVentas,
    resumenAyer: ResumenVentas | null,
  ): KpiCard[] {
    const kpis: KpiCard[] = [];

    const activos = pedidos.filter(
      (pedido) => pedido.estado === 'PENDIENTE' || pedido.estado === 'EN_PREPARACION',
    );
    const pendientes = activos.filter((pedido) => pedido.estado === 'PENDIENTE').length;
    const enCocina = activos.filter((pedido) => pedido.estado === 'EN_PREPARACION').length;

    if (this.puedeVerComprobantes) {
      const variacion =
        resumenAyer && resumenAyer.totalVentas > 0
          ? ((resumen.totalVentas - resumenAyer.totalVentas) / resumenAyer.totalVentas) * 100
          : null;
      kpis.push({
        label: 'Ventas del día',
        value: this.money(resumen.totalVentas, 0),
        detail:
          variacion === null
            ? 'Sin comparación con ayer'
            : `${variacion >= 0 ? '↑' : '↓'} ${Math.abs(variacion).toFixed(1)}% vs. ayer`,
        tone: 'terracotta',
        icon: [...ICONOS.ventas],
      });
    }

    kpis.push({
      label: 'Pedidos activos',
      value: String(activos.length),
      detail:
        activos.length > 0
          ? `${pendientes} pendientes · ${enCocina} en cocina`
          : 'Sin pedidos en curso',
      tone: 'blue',
      icon: [...ICONOS.pedidos],
    });

    if (this.puedeVerMesas) {
      const hoy = fechaISO(new Date());
      const totalMesas = mesas.length;
      const mesasOcupadas = new Set<number>();
      for (const mesa of mesas) {
        if ((mesa.estado ?? '').toUpperCase() === 'OCUPADA') {
          mesasOcupadas.add(mesa.id);
        }
      }
      for (const pedido of pedidos) {
        if (
          pedido.estado !== 'CANCELADO' &&
          pedido.mesaId !== null &&
          (pedido.horaTomadaDelPedido ?? '').startsWith(hoy)
        ) {
          mesasOcupadas.add(pedido.mesaId);
        }
      }
      const ocupadas = mesasOcupadas.size;
      const porCobrar = new Set(
        pedidos
          .filter((pedido) => pedido.estado === 'ENTREGADO' && pedido.mesaId !== null)
          .map((pedido) => pedido.mesaId),
      ).size;
      const ocupacionPct = totalMesas > 0 ? Math.round((ocupadas / totalMesas) * 100) : 0;
      kpis.push({
        label: 'Ocupación de mesas',
        value: `${ocupadas} / ${totalMesas}`,
        detail:
          totalMesas > 0 ? `${ocupacionPct}% · ${porCobrar} por cobrar` : 'Sin mesas registradas',
        tone: 'green',
        icon: [...ICONOS.mesas],
      });
    }

    if (this.puedeVerComprobantes) {
      kpis.push({
        label: 'Ticket promedio',
        value: this.money(resumen.promedioTicket, 2),
        detail:
          resumen.cantidadComprobantes > 0
            ? `${resumen.cantidadComprobantes} comprobantes hoy`
            : 'Sin comprobantes hoy',
        tone: 'terracotta',
        icon: [...ICONOS.ticket],
      });
    }

    return kpis;
  }

  private construirBarras(comprobantes: Comprobante[]): HourBar[] {
    const porHora = new Map<number, number>();
    for (const comprobante of comprobantes) {
      const hora = Number.parseInt((comprobante.horaEmision ?? '').slice(0, 2), 10);
      if (Number.isFinite(hora)) {
        porHora.set(hora, (porHora.get(hora) ?? 0) + comprobante.precioTotal);
      }
    }

    let inicio = 12;
    let fin = 22;
    if (porHora.size > 0) {
      inicio = Math.min(inicio, ...porHora.keys());
      fin = Math.max(fin, ...porHora.keys());
    }

    const horas: number[] = [];
    for (let hora = inicio; hora <= fin; hora++) {
      horas.push(hora);
    }

    const maximo = Math.max(0, ...horas.map((hora) => porHora.get(hora) ?? 0));
    let picoAsignado = false;

    return horas.map((hora) => {
      const valor = porHora.get(hora) ?? 0;
      const height = maximo > 0 ? Math.max(6, Math.round((valor / maximo) * 130)) : 6;
      const esPico = maximo > 0 && valor === maximo && !picoAsignado;
      if (esPico) {
        picoAsignado = true;
      }
      return {
        label: `${hora} h`,
        height,
        peak: esPico ? true : undefined,
        tag: esPico ? this.corto(valor) : undefined,
      };
    });
  }

  private construirPagos(comprobantes: Comprobante[]): PaymentMethod[] {
    const agregado = new Map<string, number>();
    for (const comprobante of comprobantes) {
      const meta = COLORES_PAGO[comprobante.tipoPago];
      if (!meta) {
        continue;
      }
      const actual = agregado.get(meta.label) ?? 0;
      agregado.set(meta.label, actual + comprobante.precioTotal);
    }

    const metodos: PaymentMethod[] = [...agregado.entries()]
      .map(([label, value]) => ({
        label,
        value,
        amount: this.money(value, 0),
        color: Object.values(COLORES_PAGO).find((meta) => meta.label === label)?.color ?? '#8a6d5c',
      }))
      .sort((a, b) => b.value - a.value);

    if (metodos.length === 0) {
      return [
        { label: 'Tarjeta', amount: this.money(0, 0), value: 0, color: '#b85327' },
        { label: 'Efectivo', amount: this.money(0, 0), value: 0, color: '#2b2018' },
        { label: 'Yape / Plin', amount: this.money(0, 0), value: 0, color: '#e0a94e' },
      ];
    }
    return metodos;
  }

  private construirPlatos(pedidos: Pedido[]): { lista: TopDish[]; porciones: number } {
    const hoy = fechaISO(new Date());
    const agregado = new Map<string, { porciones: number; monto: number }>();

    for (const pedido of pedidos) {
      if (pedido.estado === 'CANCELADO') {
        continue;
      }
      if (!(pedido.horaTomadaDelPedido ?? '').startsWith(hoy)) {
        continue;
      }
      for (const detalle of pedido.detalles ?? []) {
        const actual = agregado.get(detalle.platoNombre) ?? { porciones: 0, monto: 0 };
        actual.porciones += detalle.cantidad;
        actual.monto += detalle.subtotal;
        agregado.set(detalle.platoNombre, actual);
      }
    }

    const lista = [...agregado.entries()]
      .map(([name, dato]) => ({
        name,
        portions: dato.porciones,
        amount: this.money(dato.monto, 0),
      }))
      .sort((a, b) => b.portions - a.portions)
      .slice(0, 5);

    const porciones = [...agregado.values()].reduce((sum, dato) => sum + dato.porciones, 0);
    return { lista, porciones };
  }

  private construirAlertas(insumos: InsumoBackend[]): StockAlert[] {
    return insumos
      .slice()
      .sort(
        (a, b) =>
          a.stockActual / Math.max(a.stockMinimo, 1) - b.stockActual / Math.max(b.stockMinimo, 1),
      )
      .map((insumo) => ({
        name: insumo.nombre,
        minimum: `Mín. ${this.cortoNumero(insumo.stockMinimo)} ${insumo.unidadMedida}`,
        current: `${this.cortoNumero(insumo.stockActual)} ${insumo.unidadMedida}`,
      }))
      .slice(0, 4);
  }

  private buildDonutGradient(payments: PaymentMethod[], total: number): string {
    const gap = 1.4;
    let cursor = 0;

    const stops = payments.map((method) => {
      const share = (method.value / total) * 100;
      const from = cursor + gap / 2;
      const to = cursor + share - gap / 2;
      cursor += share;
      return `${method.color} ${from.toFixed(2)}% ${to.toFixed(2)}%`;
    });

    return `conic-gradient(${stops.join(', ')})`;
  }

  private money(valor: number, decimales: number): string {
    const monto = valor ?? 0;
    return `S/ ${monto.toLocaleString('es-PE', {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    })}`;
  }

  private corto(valor: number): string {
    if (valor >= 1000) {
      return `S/ ${(valor / 1000).toFixed(1)}k`;
    }
    return `S/ ${Math.round(valor)}`;
  }

  private cortoNumero(valor: number): string {
    return String(Math.round(valor * 100) / 100);
  }

  private turnoDeAhora(): string {
    const hora = new Date().getHours();
    if (hora < 12) {
      return 'mañana';
    }
    if (hora < 18) {
      return 'tarde';
    }
    return 'noche';
  }
}
