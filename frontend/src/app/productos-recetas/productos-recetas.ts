import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  CatalogoService,
  IngredientePlato,
  Plato,
} from '../core/catalogo.service';
import { SesionService } from '../core/sesion.service';
import { SidebarComponent } from '../shared/sidebar/sidebar.component';

type EstadoProducto = 'disponible' | 'pausado';

interface InsumoPorcion {
  insumo: string;
  cantidad: string;
  costo: number;
}

interface Producto {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  precio: number;
  estado: EstadoProducto;
  imagen: string;
  porciones: number;
  minutos: number;
  preparacion: string;
  receta: InsumoPorcion[];
}

interface CategoriaChip {
  key: string;
  label: string;
  count: number;
}

@Component({
  selector: 'app-productos-recetas',
  imports: [SidebarComponent, FormsModule],
  templateUrl: './productos-recetas.html',
})
export class ProductosRecetas {
  private readonly router = inject(Router);
  private readonly sesion = inject(SesionService);
  private readonly catalogo = inject(CatalogoService);

  readonly sidebarOpen = signal(false);
  readonly activeSection = signal('Productos y recetas');
  readonly dateLabel = new Intl.DateTimeFormat('es-PE', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  readonly searchTerm = signal('');
  readonly searchOpen = signal(false);
  readonly categoriaActiva = signal('todos');
  readonly selectedId = signal<number | null>(null);

  readonly cargando = signal(true);
  readonly aviso = signal('');
  readonly failedImages = signal<Record<string, boolean>>({});

  readonly modalProducto = signal(false);
  readonly guardandoProducto = signal(false);
  readonly errorProducto = signal('');
  readonly formNombre = signal('');
  readonly formCategoria = signal('');
  readonly formPrecio = signal<number | null>(null);
  readonly formPorciones = signal<number | null>(4);
  readonly formMinutos = signal<number | null>(15);
  readonly formDescripcion = signal('');
  readonly formActivo = signal(true);

  readonly esAdmin = computed(() => this.sesion.rol() === 'ADMINISTRADOR');

  private avisoTimer: ReturnType<typeof setTimeout> | null = null;

  readonly productos = signal<Producto[]>([]);

  constructor() {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.catalogo.listarPlatos().subscribe({
      next: (platos) => {
        if (platos.length === 0) {
          this.productos.set([]);
          this.cargando.set(false);
          return;
        }
        forkJoin(
          platos.map((plato) =>
            this.catalogo.listarIngredientes(plato.id).pipe(
              catchError(() => of([] as IngredientePlato[]))
            )
          )
        ).subscribe((recetas) => {
          this.productos.set(
            platos.map((plato, indice) =>
              this.construirProducto(plato, recetas[indice] ?? [])
            )
          );
          this.aseleccionarPrimero(platos);
          this.cargando.set(false);
          if (recetas.every((lista) => lista.length === 0)) {
            this.mostrarAviso('No se pudieron cargar las recetas de los platos.');
          }
        });
      },
      error: () => {
        this.productos.set([]);
        this.cargando.set(false);
        this.mostrarAviso('No se pudo cargar la carta. Intenta de nuevo.');
      },
    });
  }

  readonly chips = computed<CategoriaChip[]>(() => {
    const productos = this.productos();
    const total = productos.length;
    const base: CategoriaChip[] = [{ key: 'todos', label: 'Todos', count: total }];

    for (const producto of productos) {
      const existente = base.find((chip) => chip.key === producto.categoria);
      if (existente) {
        existente.count += 1;
      } else {
        base.push({ key: producto.categoria, label: producto.categoria, count: 1 });
      }
    }

    return base;
  });

  readonly filtered = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const categoria = this.categoriaActiva();

    return this.productos().filter((producto) => {
      const matchesCategoria = categoria === 'todos' || producto.categoria === categoria;
      const matchesTerm =
        term === '' ||
        producto.nombre.toLowerCase().includes(term) ||
        producto.codigo.toLowerCase().includes(term) ||
        producto.categoria.toLowerCase().includes(term);
      return matchesCategoria && matchesTerm;
    });
  });

  readonly seleccionado = computed(
    () => this.productos().find((producto) => producto.id === this.selectedId()) ?? null
  );

  readonly pausados = computed(() =>
    this.productos().filter((producto) => producto.estado === 'pausado')
  );

  readonly estadoBadge: Record<EstadoProducto, string> = {
    disponible: 'bg-ok-50 text-ok-700',
    pausado: 'bg-danger-100 text-danger-700',
  };

  readonly estadoPunto: Record<EstadoProducto, string> = {
    disponible: 'bg-ok-600',
    pausado: 'bg-danger-600',
  };

  costoDe(producto: Producto): number {
    const total = producto.receta.reduce((sum, item) => sum + item.costo, 0);
    return Math.round(total * 100) / 100;
  }

  margenDe(producto: Producto): number {
    if (producto.precio <= 0) {
      return 0;
    }
    const margen = ((producto.precio - this.costoDe(producto)) / producto.precio) * 100;
    return Math.round(margen * 10) / 10;
  }

  money(value: number): string {
    return `S/ ${value.toFixed(2)}`;
  }

  moneyCard(value: number): string {
    const entero = Number.isInteger(value) ? value.toString() : value.toFixed(2);
    return `S/ ${entero}`;
  }

  seleccionar(id: number): void {
    this.selectedId.set(id);
  }

  setCategoria(key: string): void {
    this.categoriaActiva.set(key);
  }

  toggleSearch(): void {
    this.searchOpen.update((open) => !open);
    if (!this.searchOpen()) {
      this.searchTerm.set('');
    }
  }

  onSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  markFailed(id: number): void {
    this.failedImages.update((map) => ({ ...map, [id]: true }));
  }

  actualizarCostos(): void {
    this.cargar();
    this.mostrarAviso('Costos recalculados con las existencias actuales del inventario.');
  }

  nuevoProducto(): void {
    this.formNombre.set('');
    this.formCategoria.set('');
    this.formPrecio.set(null);
    this.formPorciones.set(4);
    this.formMinutos.set(15);
    this.formDescripcion.set('');
    this.formActivo.set(true);
    this.errorProducto.set('');
    this.modalProducto.set(true);
  }

  cerrarModalProducto(): void {
    if (this.guardandoProducto()) {
      return;
    }
    this.modalProducto.set(false);
    this.errorProducto.set('');
  }

  guardarProducto(): void {
    const nombre = this.formNombre().trim();
    const categoria = this.formCategoria().trim();
    const precio = this.formPrecio();

    if (!nombre) {
      this.errorProducto.set('El nombre del producto es obligatorio.');
      return;
    }
    if (!categoria) {
      this.errorProducto.set('La categoría es obligatoria.');
      return;
    }
    if (precio == null || !Number.isFinite(precio) || precio <= 0) {
      this.errorProducto.set('El precio debe ser mayor a 0.');
      return;
    }

    this.guardandoProducto.set(true);
    this.errorProducto.set('');
    this.catalogo
      .crearPlato({
        nombre,
        categoria,
        precio,
        activo: this.formActivo(),
        descripcion: this.formDescripcion().trim() || null,
        imagen: null,
        porciones: this.formPorciones(),
        minutosPreparacion: this.formMinutos(),
      })
      .subscribe({
        next: (plato) => {
          this.guardandoProducto.set(false);
          this.modalProducto.set(false);
          this.mostrarAviso(`Producto "${plato.nombre}" creado correctamente.`);
          this.cargar();
        },
        error: (error: unknown) => {
          this.guardandoProducto.set(false);
          const mensaje =
            (error as { error?: { mensaje?: string } })?.error?.mensaje ??
            'No se pudo crear el producto. Intenta de nuevo.';
          this.errorProducto.set(mensaje);
        },
      });
  }

  editarReceta(): void {
    const producto = this.seleccionado();
    this.mostrarAviso(
      producto ? `Editando receta de ${producto.nombre} (próximamente).` : 'Selecciona un producto.'
    );
  }

  duplicar(): void {
    const producto = this.seleccionado();
    this.mostrarAviso(
      producto
        ? `${producto.nombre} duplicado como borrador (próximamente).`
        : 'Selecciona un producto.'
    );
  }

  revisarStock(): void {
    void this.router.navigate(['/inventario']);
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

  private construirProducto(plato: Plato, ingredientes: IngredientePlato[]): Producto {
    const receta: InsumoPorcion[] = ingredientes.map((ingrediente) => {
      const cantidad = ingrediente.cantidadRequerida ?? 0;
      const insumo = ingrediente.insumo;
      const costoUnitario = insumo?.costoUnitario ?? 0;
      const unidad = (insumo?.unidadMedida ?? '').trim().toLowerCase();
      return {
        insumo: insumo?.nombre ?? 'Insumo sin nombre',
        cantidad: unidad ? `${cantidad.toFixed(3)} ${unidad}` : `${cantidad}`,
        costo: Math.round(cantidad * costoUnitario * 100) / 100,
      };
    });

    return {
      id: plato.id,
      codigo: plato.codigo?.trim() || `PL-${String(plato.id).padStart(3, '0')}`,
      nombre: plato.nombre,
      categoria: plato.categoria,
      precio: plato.precio,
      estado: plato.activo ? 'disponible' : 'pausado',
      imagen: plato.imagen ?? '',
      porciones: plato.porciones ?? 4,
      minutos: plato.minutosPreparacion ?? 15,
      preparacion: plato.descripcion ?? '',
      receta,
    };
  }

  private aseleccionarPrimero(platos: Plato[]): void {
    const actual = this.selectedId();
    if (actual == null || !platos.some((plato) => plato.id === actual)) {
      this.selectedId.set(platos[0]?.id ?? null);
    }
  }

  private mostrarAviso(mensaje: string): void {
    this.aviso.set(mensaje);
    if (this.avisoTimer) {
      clearTimeout(this.avisoTimer);
    }
    this.avisoTimer = setTimeout(() => this.aviso.set(''), 3200);
  }
}
