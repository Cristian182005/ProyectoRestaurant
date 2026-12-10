import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { fechaISO } from '../core/caja.service';
import { CatalogoService, Mesa } from '../core/catalogo.service';
import { NotificationService } from '../core/notification.service';
import { Pedido, PedidoService } from '../core/pedido.service';
import { SesionService } from '../core/sesion.service';
import { SidebarComponent } from '../shared/sidebar/sidebar.component';

type TableStatus = 'libre' | 'ocupada' | 'reservada' | 'por-cobrar';
type ZoneKey = 'todas' | 'principal' | 'terraza' | 'privado';

interface SalonTable {
  id: string;
  label: string;
  zone: string;
  zoneKey: Exclude<ZoneKey, 'todas'>;
  capacity: number;
  status: TableStatus;
  title: string;
  subtitle: string;
  amount: string;
}

interface MetricCard {
  value: string;
  label: string;
  icon: string[];
}

interface ZoneFilter {
  key: ZoneKey;
  label: string;
}

const ZONE_LABELS: Record<Exclude<ZoneKey, 'todas'>, string> = {
  principal: 'Salón principal',
  terraza: 'Terraza',
  privado: 'Privado',
};

const ICONOS = {
  comensales: [
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
    'M22 21v-2a4 4 0 0 0-3-3.87',
    'M16 3.13a4 4 0 0 1 0 7.75',
  ],
  rotacion: [
    'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8',
    'M21 3v5h-5',
    'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16',
    'M3 21v-5h5',
  ],
  reservas: [
    'M8 2v4',
    'M16 2v4',
    'M3 10h18',
    'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  ],
  venta: [
    'M9 4H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2',
    'M9 4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1H9z',
    'M9 12h6',
    'M9 16h4',
  ],
} as const;

@Component({
  selector: 'app-salon',
  imports: [SidebarComponent, FormsModule],
  templateUrl: './salon.component.html',
  styleUrl: './salon.component.css',
})
export class SalonComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly sesion = inject(SesionService);
  private readonly catalogoService = inject(CatalogoService);
  private readonly pedidoService = inject(PedidoService);
  private readonly notificaciones = inject(NotificationService);

  readonly sidebarOpen = signal(false);
  readonly activeSection = signal('Salón');
  readonly activeZone = signal<ZoneKey>('todas');
  readonly draggingId = signal<string | null>(null);
  readonly dateLabel = new Intl.DateTimeFormat('es-PE', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  readonly subtitulo = signal('Mapa en vivo');
  readonly tables = signal<SalonTable[]>([]);
  readonly metrics = signal<MetricCard[]>([
    { value: '—', label: 'Comensales en salón', icon: [...ICONOS.comensales] },
    { value: '—', label: 'Rotación promedio', icon: [...ICONOS.rotacion] },
    { value: '—', label: 'Reservas próximas', icon: [...ICONOS.reservas] },
    { value: '—', label: 'Venta abierta', icon: [...ICONOS.venta] },
  ]);

  readonly zoneFilters: ZoneFilter[] = [
    { key: 'todas', label: 'Todas' },
    { key: 'principal', label: 'Salón principal' },
    { key: 'terraza', label: 'Terraza' },
    { key: 'privado', label: 'Privado' },
  ];

  readonly statusLabels: Record<TableStatus, string> = {
    libre: 'Libre',
    ocupada: 'Ocupada',
    reservada: 'Reservada',
    'por-cobrar': 'Por cobrar',
  };

  readonly modalMesa = signal(false);
  readonly guardandoMesa = signal(false);
  readonly errorMesa = signal('');
  readonly mesaNumero = signal<number | null>(null);
  readonly mesaCapacidad = signal<number | null>(4);
  readonly mesaZona = signal<'principal' | 'terraza' | 'privado'>('principal');

  private readonly refresco = setInterval(() => this.recargar(), 45_000);

  constructor() {
    this.recargar();
  }

  ngOnDestroy(): void {
    clearInterval(this.refresco);
  }

  readonly filteredTables = computed(() => {
    const zone = this.activeZone();
    return zone === 'todas'
      ? this.tables()
      : this.tables().filter((table) => table.zoneKey === zone);
  });

  readonly zoneCounts = computed(() => {
    const counts: Record<ZoneKey, number> = { todas: 0, principal: 0, terraza: 0, privado: 0 };
    for (const table of this.tables()) {
      counts.todas += 1;
      counts[table.zoneKey] += 1;
    }
    return counts;
  });

  readonly statusCounts = computed(() => {
    const counts: Record<TableStatus, number> = { libre: 0, ocupada: 0, reservada: 0, 'por-cobrar': 0 };
    for (const table of this.filteredTables()) {
      counts[table.status] += 1;
    }
    return counts;
  });

  onDragStart(event: DragEvent, id: string): void {
    this.draggingId.set(id);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id);
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
  }

  onDrop(targetId: string): void {
    const sourceId = this.draggingId();
    this.draggingId.set(null);
    if (!sourceId || sourceId === targetId) {
      return;
    }

    this.tables.update((tables) => {
      const next = [...tables];
      const from = next.findIndex((table) => table.id === sourceId);
      if (from === -1) {
        return tables;
      }
      const [moved] = next.splice(from, 1);
      const to = next.findIndex((table) => table.id === targetId);
      next.splice(to === -1 ? next.length : to, 0, moved);
      return next;
    });
  }

  onDragEnd(): void {
    this.draggingId.set(null);
  }

  toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  abrirModalMesa(): void {
    this.mesaNumero.set(null);
    this.mesaCapacidad.set(4);
    this.mesaZona.set('principal');
    this.errorMesa.set('');
    this.modalMesa.set(true);
  }

  cerrarModalMesa(): void {
    if (this.guardandoMesa()) {
      return;
    }
    this.modalMesa.set(false);
    this.errorMesa.set('');
  }

  crearMesa(): void {
    const numero = this.mesaNumero();
    const capacidad = this.mesaCapacidad();

    if (numero == null || !Number.isInteger(numero) || numero <= 0) {
      this.errorMesa.set('Ingresa un número de mesa válido (mayor a 0).');
      return;
    }
    if (capacidad == null || !Number.isInteger(capacidad) || capacidad <= 0) {
      this.errorMesa.set('La capacidad debe ser un número mayor a 0.');
      return;
    }

    this.guardandoMesa.set(true);
    this.errorMesa.set('');
    this.catalogoService
      .crearMesa({ numero, estado: 'LIBRE', capacidad, zona: this.mesaZona() })
      .subscribe({
        next: (mesa) => {
          this.guardandoMesa.set(false);
          this.modalMesa.set(false);
          this.notificaciones.exito(`Mesa ${mesa.numero} creada correctamente.`);
          this.recargar();
        },
        error: (error: unknown) => {
          this.guardandoMesa.set(false);
          const mensaje =
            (error as { error?: { mensaje?: string } })?.error?.mensaje ??
            'No se pudo crear la mesa. Intenta de nuevo.';
          this.errorMesa.set(mensaje);
        },
      });
  }

  onLogout(): void {
    this.sesion.cerrarSesion();
    void this.router.navigate(['/']);
  }

  private recargar(): void {
    forkJoin({
      mesas: this.catalogoService.listarMesas().pipe(catchError(() => of([] as Mesa[]))),
      pedidos: this.pedidoService.listar().pipe(catchError(() => of([] as Pedido[]))),
    }).subscribe(({ mesas, pedidos }) => {
      const hoy = fechaISO(new Date());
      const pedidosDeHoy = pedidos.filter(
        (pedido) =>
          pedido.estado !== 'CANCELADO' &&
          (pedido.horaTomadaDelPedido ?? '').startsWith(hoy),
      );
      const nuevas = this.mapearMesas(mesas, pedidosDeHoy);
      this.tables.update((anteriores) => this.mezclarOrden(anteriores, nuevas));
      this.metrics.set(this.construirMetricas(this.tables(), pedidosDeHoy));

      const ocupadas = nuevas.filter(
        (mesa) => mesa.status === 'ocupada' || mesa.status === 'por-cobrar',
      ).length;
      this.subtitulo.set(`Mapa en vivo · ${nuevas.length} mesas · ${ocupadas} ocupadas`);
    });
  }

  private mapearMesas(mesas: Mesa[], pedidos: Pedido[]): SalonTable[] {
    const pedidosPorMesa = new Map<number, Pedido[]>();
    for (const pedido of pedidos) {
      if (pedido.mesaId === null) {
        continue;
      }
      const lista = pedidosPorMesa.get(pedido.mesaId) ?? [];
      lista.push(pedido);
      pedidosPorMesa.set(pedido.mesaId, lista);
    }

    const indicePorZona: Record<string, number> = {};

    return mesas
      .slice()
      .sort((a, b) => a.numero - b.numero)
      .map((mesa) => {
        const zoneKey = this.zoneKeyDe(mesa.zona);
        indicePorZona[zoneKey] = (indicePorZona[zoneKey] ?? 0) + 1;
        const zonaLabel = ZONE_LABELS[zoneKey];
        const label = this.labelDe(zoneKey, indicePorZona[zoneKey]);

        const pedidosMesa = (pedidosPorMesa.get(mesa.id) ?? []).slice().sort((a, b) =>
          (b.horaTomadaDelPedido ?? '').localeCompare(a.horaTomadaDelPedido ?? ''),
        );
        const vigente = pedidosMesa[0] ?? null;
        const estadoMesa = (mesa.estado ?? '').toUpperCase();

        let status: TableStatus;
        let title: string;
        let subtitle: string;
        let amount: string;

        if (vigente && vigente.estado === 'ENTREGADO') {
          status = 'por-cobrar';
          title = `Pedido #${vigente.id}`;
          subtitle = this.minutosDe(vigente.horaTomadaDelPedido);
          amount = this.money(vigente.total);
        } else if (vigente) {
          status = 'ocupada';
          title = `Pedido #${vigente.id}`;
          subtitle = this.minutosDe(vigente.horaTomadaDelPedido);
          amount = this.money(vigente.total);
        } else if (estadoMesa === 'RESERVADA') {
          status = 'reservada';
          title = 'Reserva registrada';
          subtitle = zonaLabel;
          amount = '—';
        } else if (estadoMesa === 'OCUPADA') {
          status = 'ocupada';
          title = 'En uso';
          subtitle = zonaLabel;
          amount = '—';
        } else {
          status = 'libre';
          title = 'Disponible para asignar';
          subtitle = zonaLabel;
          amount = '—';
        }

        return {
          id: String(mesa.id),
          label,
          zone: zonaLabel,
          zoneKey,
          capacity: mesa.capacidad,
          status,
          title,
          subtitle,
          amount,
        };
      });
  }

  private construirMetricas(tablas: SalonTable[], pedidos: Pedido[]): MetricCard[] {
    const enSalon = tablas.filter(
      (mesa) => mesa.status === 'ocupada' || mesa.status === 'por-cobrar',
    );
    const comensales = enSalon.reduce((sum, mesa) => sum + mesa.capacity, 0);

    const minutos = pedidos
      .filter((pedido) => pedido.estado === 'PENDIENTE' || pedido.estado === 'EN_PREPARACION')
      .map((pedido) => this.minutosNumeros(pedido.horaTomadaDelPedido))
      .filter((minutos) => Number.isFinite(minutos));
    const promedio =
      minutos.length > 0
        ? Math.round(minutos.reduce((sum, valor) => sum + valor, 0) / minutos.length)
        : null;
    const rotacion =
      promedio === null
        ? '—'
        : promedio >= 60
          ? `${Math.floor(promedio / 60)} h ${promedio % 60} min`
          : `${promedio} min`;

    const reservas = tablas.filter((mesa) => mesa.status === 'reservada').length;
    const ventaAbierta = pedidos.reduce((sum, pedido) => sum + pedido.total, 0);

    return [
      { value: String(comensales), label: 'Comensales en salón', icon: [...ICONOS.comensales] },
      { value: rotacion, label: 'Rotación promedio', icon: [...ICONOS.rotacion] },
      { value: String(reservas), label: 'Reservas próximas', icon: [...ICONOS.reservas] },
      { value: this.money(ventaAbierta), label: 'Venta abierta', icon: [...ICONOS.venta] },
    ];
  }

  private mezclarOrden(anteriores: SalonTable[], nuevas: SalonTable[]): SalonTable[] {
    const pendientes = new Map(nuevas.map((mesa) => [mesa.id, mesa]));
    const resultado: SalonTable[] = [];
    for (const anterior of anteriores) {
      const actual = pendientes.get(anterior.id);
      if (actual) {
        resultado.push(actual);
        pendientes.delete(anterior.id);
      }
    }
    for (const restante of pendientes.values()) {
      resultado.push(restante);
    }
    return resultado;
  }

  private zoneKeyDe(zona: string | null | undefined): Exclude<ZoneKey, 'todas'> {
    const valor = (zona ?? '').trim().toLowerCase();
    if (valor === 'terraza' || valor === 'privado') {
      return valor;
    }
    return 'principal';
  }

  private labelDe(zoneKey: Exclude<ZoneKey, 'todas'>, indice: number): string {
    if (zoneKey === 'terraza') {
      return `T${indice}`;
    }
    if (zoneKey === 'privado') {
      return `P${indice}`;
    }
    return String(indice).padStart(2, '0');
  }

  private minutosDe(hora: string): string {
    const minutos = this.minutosNumeros(hora);
    return Number.isFinite(minutos) ? `${minutos} min` : '—';
  }

  private minutosNumeros(hora: string): number {
    const tiempo = Date.parse(hora ?? '');
    if (!Number.isFinite(tiempo)) {
      return Number.NaN;
    }
    return Math.max(0, Math.round((Date.now() - tiempo) / 60_000));
  }

  private money(valor: number): string {
    return `S/ ${Math.round(valor ?? 0).toLocaleString('es-PE')}`;
  }
}
