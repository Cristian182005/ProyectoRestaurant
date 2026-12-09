import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { Pedidos } from './pedidos';
import { Pedido } from '../core/pedido.service';
import { SesionService } from '../core/sesion.service';

const PEDIDO: Pedido = {
  id: 5,
  estado: 'PENDIENTE',
  horaTomadaDelPedido: '2026-11-19T12:30:00',
  mesaId: 2,
  mesaNumero: 3,
  empleadoId: 4,
  total: 118,
  detalles: [
    {
      id: 10,
      pedidoId: 5,
      platoId: 7,
      platoNombre: 'Lomo saltado',
      cantidad: 1,
      precioUnitario: 118,
      subtotal: 118,
    },
  ],
};

describe('Pedidos', () => {
  let fixture: ComponentFixture<Pedidos>;
  let componente: Pedidos;
  let http: HttpTestingController;
  let router: Router;
  let sesion: SesionService;

  const responderCargaInicial = () => {
    http
      .expectOne((req) => req.url.endsWith('/pedidos') && req.method === 'GET')
      .flush([PEDIDO]);
    http
      .expectOne((req) => req.url.endsWith('/platos') && req.method === 'GET')
      .flush([
        {
          id: 7,
          nombre: 'Lomo saltado',
          descripcion: '',
          imagen: '',
          activo: true,
          categoria: 'Platos principales',
          precio: 118,
        },
      ]);
    http
      .expectOne((req) => req.url.endsWith('/mesas') && req.method === 'GET')
      .flush([{ id: 2, numero: 3, estado: 'OCUPADA', capacidad: 4 }]);
  };

  const iniciarSesionConEmpleado = () => {
    sesion.guardar(
      {
        token: 'token',
        email: 'mozo@elhornero.test',
        rol: 'MOZO',
        expiraEn: '2999-01-01T00:00:00.000Z',
        id: 2,
        empleadoId: 4,
      },
      false
    );
  };

  const textoError = (id: string): string =>
    (fixture.nativeElement as HTMLElement).querySelector(`#${id}`)?.textContent?.trim() ?? '';

  const formularioModal = (): HTMLFormElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLFormElement>('form[role="dialog"]');

  const botonCrear = (): HTMLButtonElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'form[role="dialog"] button[type="submit"]',
    );

  const agregarPlato = (id: number): void => {
    componente.agregarNuevoItem({ target: { value: String(id) } } as unknown as Event);
  };

  const respuestaNuevoPedido = {
    id: 6,
    estado: 'PENDIENTE',
    horaTomadaDelPedido: '2026-11-19T13:00:00',
    mesaId: 2,
    mesaNumero: 3,
    empleadoId: 4,
    total: 118,
    detalles: [],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Pedidos],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(Pedidos);
    componente = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    sesion = TestBed.inject(SesionService);
    sesion.cerrarSesion();
  });

  afterEach(() => {
    sesion.cerrarSesion();
    http.verify();
  });

  it('carga pedidos y catálogos del backend y renderiza el pedido', () => {
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();

    expect(componente.pedidos().length).toBe(1);
    expect(componente.selected().id).toBe('#5');
    expect(componente.selected().estado).toBe('Por cobrar');
    expect(componente.nombrePlato(7)).toBe('Lomo saltado');
    expect(fixture.nativeElement.textContent).toContain('#5');
  });

  it('cambia el estado del pedido seleccionado con PUT y notifica', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.cambiarEstado('EN_PREPARACION');
    const peticion = http.expectOne(
      (req) => req.url.endsWith('/pedidos/5/estado') && req.method === 'PUT'
    );
    expect(peticion.request.body).toEqual({ estado: 'EN_PREPARACION' });
    peticion.flush({ ...PEDIDO, estado: 'EN_PREPARACION' });

    expect(componente.selected().estadoBackend).toBe('EN_PREPARACION');
    expect(componente.selected().estado).toBe('En preparación');
    expect(componente.notificaciones.mensaje()).toContain('En preparación');
  });

  it('navega a caja con el pedido al cobrar', () => {
    fixture.detectChanges();
    responderCargaInicial();

    const navegar = spyOn(router, 'navigate').and.resolveTo(true);
    componente.cobrar();

    expect(navegar).toHaveBeenCalledWith(['/caja-ventas'], {
      queryParams: { pedido: 5 },
    });
  });

  it('valida el formulario de nuevo pedido antes de crear', () => {
    iniciarSesionConEmpleado();
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirNuevoPedido();
    componente.formularioNuevo.controls.mesa.setValue(null);
    componente.crearPedido();
    expect(componente.mensajeErrorMesa()).toBe('Selecciona una mesa.');

    componente.formularioNuevo.controls.mesa.setValue(2);
    componente.crearPedido();
    expect(componente.mensajeErrorPlatos()).toBe('Agrega al menos un plato al pedido.');
  });

  it('crea un pedido válido con mesa, platos y empleado de la sesión', () => {
    iniciarSesionConEmpleado();
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirNuevoPedido();
    agregarPlato(7);
    expect(componente.formularioNuevo.valid).toBeTrue();

    componente.crearPedido();
    const peticion = http.expectOne(
      (req) => req.url.endsWith('/pedidos') && req.method === 'POST'
    );
    expect(peticion.request.body).toEqual({
      mesaId: 2,
      empleadoId: 4,
      items: [{ platoId: 7, cantidad: 1 }],
    });
    peticion.flush(respuestaNuevoPedido);

    expect(componente.modalNuevoAbierto()).toBeFalse();
    expect(componente.pedidos().length).toBe(2);
    expect(componente.notificaciones.mensaje()).toContain('creado correctamente');
  });

  it('muestra el error de mesa debajo del campo cuando no hay mesa seleccionada', () => {
    iniciarSesionConEmpleado();
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirNuevoPedido();
    componente.formularioNuevo.controls.mesa.setValue(null);
    componente.crearPedido();
    fixture.detectChanges();

    expect(textoError('error-mesa')).toBe('Selecciona una mesa.');
    expect(componente.formularioNuevo.invalid).toBeTrue();
  });

  it('no crea el pedido si la sesión no tiene empleado asociado', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirNuevoPedido();
    agregarPlato(7);
    componente.crearPedido();

    expect(componente.formError()).toBe('La sesión no tiene un empleado asociado.');
    expect(componente.modalNuevoAbierto()).toBeTrue();
  });

  it('muestra el error de platos cuando el pedido no tiene detalles', () => {
    iniciarSesionConEmpleado();
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirNuevoPedido();
    componente.crearPedido();
    fixture.detectChanges();

    expect(textoError('error-platos')).toBe('Agrega al menos un plato al pedido.');
    expect(componente.formularioNuevo.invalid).toBeTrue();
  });

  it('rechaza cantidades vacías, cero o negativas en el detalle del pedido', () => {
    fixture.detectChanges();
    responderCargaInicial();
    componente.select(componente.pedidos()[0]);
    fixture.detectChanges();

    const cantidad = componente.formularioDetalle.controls.cantidad;

    cantidad.setValue(null);
    componente.agregarDetalle();
    fixture.detectChanges();
    expect(textoError('error-cantidad')).toBe('La cantidad es obligatoria.');

    cantidad.setValue(0);
    componente.agregarDetalle();
    fixture.detectChanges();
    expect(textoError('error-cantidad')).toBe('La cantidad debe ser un entero mayor a 0.');

    cantidad.setValue(-3);
    componente.agregarDetalle();
    fixture.detectChanges();
    expect(textoError('error-cantidad')).toBe('La cantidad debe ser un entero mayor a 0.');
  });

  it('agrega y elimina platos en el modal de nuevo pedido', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirNuevoPedido();
    agregarPlato(7);
    expect(componente.formularioNuevo.controls.items.value).toEqual([
      { platoId: 7, cantidad: 1 },
    ]);

    agregarPlato(7);
    expect(componente.formularioNuevo.controls.items.value).toEqual([
      { platoId: 7, cantidad: 2 },
    ]);

    componente.cambiarNuevaCantidad(7, -1);
    expect(componente.formularioNuevo.controls.items.value).toEqual([
      { platoId: 7, cantidad: 1 },
    ]);

    componente.cambiarNuevaCantidad(7, -1);
    expect(componente.formularioNuevo.controls.items.value).toEqual([]);
  });

  it('agrega y elimina detalles del pedido seleccionado', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.formularioDetalle.setValue({ plato: 7, cantidad: 2 });
    componente.agregarDetalle();
    const agregar = http.expectOne(
      (req) => req.url.endsWith('/detalles-pedido') && req.method === 'POST'
    );
    expect(agregar.request.body).toEqual({ pedidoId: 5, platoId: 7, cantidad: 2 });
    agregar.flush({
      id: 11,
      pedidoId: 5,
      platoId: 7,
      platoNombre: 'Lomo saltado',
      cantidad: 2,
      precioUnitario: 118,
      subtotal: 236,
    });
    http
      .expectOne((req) => req.url.endsWith('/pedidos/5') && req.method === 'GET')
      .flush(PEDIDO);

    expect(componente.formularioDetalle.value.plato).toBeNull();
    expect(componente.formularioDetalle.value.cantidad).toBe(1);

    componente.eliminarDetalle(componente.selected().items[0]);
    const eliminar = http.expectOne(
      (req) => req.url.endsWith('/detalles-pedido/10') && req.method === 'DELETE'
    );
    eliminar.flush(null);
    http
      .expectOne((req) => req.url.endsWith('/pedidos/5') && req.method === 'GET')
      .flush(PEDIDO);
  });

  it('mantiene el modal y muestra error cuando el backend rechaza la creación', () => {
    iniciarSesionConEmpleado();
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirNuevoPedido();
    agregarPlato(7);
    componente.crearPedido();
    http
      .expectOne((req) => req.url.endsWith('/pedidos') && req.method === 'POST')
      .flush('Error interno', { status: 500, statusText: 'Server Error' });

    expect(componente.formError()).toBe('No se pudo crear el pedido. Revisa los datos.');
    expect(componente.modalNuevoAbierto()).toBeTrue();
    expect(componente.cargandoNuevo()).toBeFalse();
  });

  it('permite crear el pedido enviando el formulario con Enter', () => {
    iniciarSesionConEmpleado();
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirNuevoPedido();
    agregarPlato(7);
    fixture.detectChanges();

    const formulario = formularioModal();
    expect(formulario).not.toBeNull();
    formulario?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    const peticion = http.expectOne(
      (req) => req.url.endsWith('/pedidos') && req.method === 'POST'
    );
    peticion.flush(respuestaNuevoPedido);

    expect(componente.modalNuevoAbierto()).toBeFalse();
  });

  it('deshabilita el botón de crear cuando el formulario es inválido o está procesando', () => {
    iniciarSesionConEmpleado();
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirNuevoPedido();
    fixture.detectChanges();
    expect(botonCrear()?.disabled).toBeTrue();

    agregarPlato(7);
    fixture.detectChanges();
    expect(botonCrear()?.disabled).toBeFalse();

    componente.crearPedido();
    fixture.detectChanges();
    expect(botonCrear()?.disabled).toBeTrue();

    http
      .expectOne((req) => req.url.endsWith('/pedidos') && req.method === 'POST')
      .flush(respuestaNuevoPedido);
    fixture.detectChanges();
    expect(componente.modalNuevoAbierto()).toBeFalse();
  });
});
