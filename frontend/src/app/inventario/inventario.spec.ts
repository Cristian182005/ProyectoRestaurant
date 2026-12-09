import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Inventario } from './inventario';
import { SesionService } from '../core/sesion.service';
import { errorInterceptor } from '../core/error.interceptor';

const INSUMOS = [
  {
    id: 1,
    nombre: 'Bife ancho crudo',
    descripcion: 'Carne vacuna',
    stockActual: 18.6,
    stockMinimo: 20,
    unidadMedida: 'kg',
    imagen: null,
  },
  {
    id: 2,
    nombre: 'Lomo fino',
    descripcion: 'Carne vacuna',
    stockActual: 12,
    stockMinimo: 5,
    unidadMedida: 'kg',
    imagen: null,
  },
];

const PROVEEDOR = {
  id: 9,
  nombre: 'Distribuidora Sur',
  ruc: '20123456789',
  email: 'ventas@proveedor.test',
  telefono: '999888777',
  direccion: 'Lima',
};

describe('Inventario', () => {
  let fixture: ComponentFixture<Inventario>;
  let componente: Inventario;
  let http: HttpTestingController;
  let sesion: SesionService;

  const responderCargaInicial = (insumos = INSUMOS) => {
    http.expectOne((req) => req.url.endsWith('/insumos') && req.method === 'GET').flush(insumos);
    http
      .expectOne((req) => req.url.endsWith('/insumos/stock-bajo') && req.method === 'GET')
      .flush([insumos[0]]);
    http.expectOne((req) => req.url.endsWith('/mermas') && req.method === 'GET').flush([
      {
        id: 4,
        insumoId: 1,
        insumo: { id: 1, nombre: 'Bife ancho crudo' },
        cantidad: 0.6,
        motivo: 'Merma',
        observacion: 'Corte',
        fechaRegistro: '2026-11-19T09:15:00',
      },
    ]);
    http.expectOne((req) => req.url.endsWith('/ingresos') && req.method === 'GET').flush([
      {
        id: 3,
        fechaIngreso: '2026-11-19T08:30:00',
        proveedorId: 9,
        empleadoId: 3,
        detalles: [{ id: 7, insumoId: 2, cantidad: 5 }],
      },
    ]);
    http
      .expectOne((req) => req.url.endsWith('/proveedores') && req.method === 'GET')
      .flush([PROVEEDOR]);
  };

  const botonRegistrar = (): HTMLButtonElement => {
    const boton = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[type="submit"]'
    );
    if (!boton) {
      throw new Error('No se encontró el botón Registrar');
    }
    return boton;
  };

  const elementoError = (id: string): Element | null =>
    (fixture.nativeElement as HTMLElement).querySelector(`#${id}`);

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Inventario],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    sesion = TestBed.inject(SesionService);
    sesion.guardar(
      {
        token: 'token',
        email: 'admin@elhornero.test',
        rol: 'ADMINISTRADOR',
        expiraEn: '2999-01-01T00:00:00.000Z',
        id: 1,
        empleadoId: 3,
      },
      false
    );
    fixture = TestBed.createComponent(Inventario);
    componente = fixture.componentInstance;
  });

  afterEach(() => {
    sesion.cerrarSesion();
    http.verify();
  });

  it('carga insumos, mermas, ingresos y proveedores del backend', () => {
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();

    expect(componente.insumos().length).toBe(2);
    expect(componente.insumos()[0].codigo).toBe('INS-1');
    expect(componente.insumos()[0].estado).toBe('CRÍTICO');
    expect(componente.movimientos().length).toBe(2);
    expect(componente.movimientos()[0].variacion).toBe('-0.6');
    expect(componente.proveedores()[0].nombre).toBe('Distribuidora Sur');
    expect(fixture.nativeElement.textContent).toContain('Bife ancho crudo');
    expect(fixture.nativeElement.textContent).toContain('Valor de inventario');
  });

  it('filtra los insumos por término de búsqueda', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.searchTerm.set('lomo');
    fixture.detectChanges();

    const filas = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(filas.length).toBe(1);
    expect(filas[0].textContent).toContain('Lomo fino');
  });

  it('abre el formulario con valores por defecto y lo reinicia al volver a abrir', () => {
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();

    componente.abrirModal('INS-2');
    fixture.detectChanges();

    const form = componente.formularioMovimiento;
    expect(componente.modalAbierto()).toBeTrue();
    expect(form.controls.insumo.value).toBe('INS-2');
    expect(form.controls.tipo.value).toBe('salida');
    expect(form.controls.proveedor.value).toBe(9);
    expect(form.controls.cantidad.value).toBeNull();
    expect(form.controls.motivo.value).toBe('');
    expect(form.touched).toBeFalse();

    form.controls.cantidad.setValue(7);
    form.controls.motivo.setValue('Ajuste');
    form.markAllAsTouched();
    componente.cerrarModal();
    expect(componente.modalAbierto()).toBeFalse();

    componente.abrirModal();
    fixture.detectChanges();

    expect(form.controls.insumo.value).toBe('INS-1');
    expect(form.controls.tipo.value).toBe('salida');
    expect(form.controls.cantidad.value).toBeNull();
    expect(form.controls.motivo.value).toBe('');
    expect(form.controls.cantidad.touched).toBeFalse();
    expect(form.controls.insumo.untouched).toBeTrue();
  });

  it('muestra el mensaje de insumo cuando no hay ninguno seleccionado', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    componente.formularioMovimiento.controls.insumo.setValue('');
    componente.formularioMovimiento.controls.insumo.markAsTouched();
    fixture.detectChanges();

    expect(componente.formularioMovimiento.invalid).toBeTrue();
    expect(componente.mensajeErrorInsumo()).toBe('Selecciona un insumo válido.');

    const nodo = elementoError('error-insumo');
    expect(nodo).not.toBeNull();
    expect(nodo?.getAttribute('role')).toBe('alert');
    expect(nodo?.textContent).toContain('Selecciona un insumo válido.');
  });

  it('exige una cantidad cuando el campo está vacío', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    const cantidad = componente.formularioMovimiento.controls.cantidad;
    cantidad.setValue(null);
    cantidad.markAsTouched();

    expect(cantidad.hasError('required')).toBeTrue();
    expect(componente.formularioMovimiento.invalid).toBeTrue();
    expect(componente.mensajeErrorCantidad()).toBe('Ingresa una cantidad mayor a cero.');
  });

  it('rechaza una cantidad igual a cero', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    const cantidad = componente.formularioMovimiento.controls.cantidad;
    cantidad.setValue(0);
    cantidad.markAsTouched();

    expect(cantidad.hasError('cantidadInvalida')).toBeTrue();
    expect(componente.mensajeErrorCantidad()).toBe('Ingresa una cantidad mayor a cero.');
  });

  it('rechaza una cantidad negativa', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    const cantidad = componente.formularioMovimiento.controls.cantidad;
    cantidad.setValue(-3);
    cantidad.markAsTouched();

    expect(cantidad.hasError('cantidadInvalida')).toBeTrue();
    expect(componente.mensajeErrorCantidad()).toBe('Ingresa una cantidad mayor a cero.');
  });

  it('solo exige proveedor cuando el tipo de movimiento es entrada', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    fixture.detectChanges();

    const form = componente.formularioMovimiento;
    form.controls.cantidad.setValue(2);
    form.controls.proveedor.setValue(null);

    expect(form.controls.tipo.value).toBe('salida');
    expect(form.valid).toBeTrue();
    expect(componente.mensajeErrorProveedor()).toBeNull();
    expect(elementoError('mov-proveedor')).toBeNull();

    form.controls.tipo.setValue('entrada');
    fixture.detectChanges();

    expect(form.valid).toBeFalse();
    expect(form.hasError('proveedorRequerido')).toBeTrue();
    expect(componente.mensajeErrorProveedor()).toBe('Selecciona un proveedor.');
    expect(elementoError('mov-proveedor')).not.toBeNull();
    const nodo = elementoError('error-proveedor');
    expect(nodo?.getAttribute('role')).toBe('alert');
    expect(nodo?.textContent).toContain('Selecciona un proveedor.');

    form.controls.proveedor.setValue(9);
    fixture.detectChanges();

    expect(form.valid).toBeTrue();
    expect(componente.mensajeErrorProveedor()).toBeNull();
    expect(elementoError('error-proveedor')).toBeNull();
  });

  it('bloquea una salida mayor al stock disponible', () => {
    fixture.detectChanges();
    responderCargaInicial();

    const form = componente.formularioMovimiento;
    form.controls.insumo.setValue('INS-1');
    form.controls.tipo.setValue('salida');
    form.controls.cantidad.setValue(99);

    expect(form.hasError('stockInsuficiente')).toBeTrue();
    expect(componente.mensajeErrorCantidad()).toContain('Solo hay');
    expect(componente.mensajeErrorCantidad()).toContain('18.6 kg disponibles');
    expect(componente.insumos()[0].existencia).toBe(18.6);

    componente.registrarMovimiento();
    http.expectNone((req) => req.method === 'POST');
  });

  it('registra una salida como merma y recarga el inventario', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    const form = componente.formularioMovimiento;
    form.controls.cantidad.setValue(0.6);
    form.controls.motivo.setValue('Corte');
    componente.registrarMovimiento();

    const peticion = http.expectOne(
      (req) => req.url.endsWith('/mermas') && req.method === 'POST'
    );
    expect(peticion.request.body).toEqual({
      insumoId: 1,
      cantidad: 0.6,
      motivo: 'Corte',
      observacion: 'Corte',
      empleadoId: 3,
    });
    peticion.flush({ id: 5, insumoId: 1, cantidad: 0.6, motivo: 'Corte' });
    responderCargaInicial([{ ...INSUMOS[0], stockActual: 18 }, INSUMOS[1]]);

    expect(componente.modalAbierto()).toBeFalse();
    expect(componente.notificaciones.mensaje()).toBe('Salida registrada: Bife ancho crudo.');
    expect(componente.insumos()[0].existencia).toBe(18);
  });

  it('registra una entrada con proveedor y recarga el inventario', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-2');
    const form = componente.formularioMovimiento;
    form.controls.tipo.setValue('entrada');
    form.controls.proveedor.setValue(9);
    form.controls.cantidad.setValue(4);
    componente.registrarMovimiento();

    const peticion = http.expectOne(
      (req) => req.url.endsWith('/ingresos') && req.method === 'POST'
    );
    expect(peticion.request.body).toEqual({
      proveedorId: 9,
      empleadoId: 3,
      detalles: [{ insumoId: 2, cantidad: 4 }],
    });
    peticion.flush({
      id: 4,
      fechaIngreso: '2026-11-19T10:00:00',
      proveedorId: 9,
      empleadoId: 3,
      detalles: [],
    });
    responderCargaInicial([INSUMOS[0], { ...INSUMOS[1], stockActual: 16 }]);

    expect(componente.modalAbierto()).toBeFalse();
    expect(componente.notificaciones.mensaje()).toBe('Entrada registrada: Lomo fino.');
    expect(componente.insumos()[1].existencia).toBe(16);
  });

  it('usa el motivo predeterminado Merma cuando el campo está vacío', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    const form = componente.formularioMovimiento;
    form.controls.cantidad.setValue(0.6);
    form.controls.motivo.setValue('   ');
    componente.registrarMovimiento();

    const peticion = http.expectOne(
      (req) => req.url.endsWith('/mermas') && req.method === 'POST'
    );
    expect(peticion.request.body).toEqual({
      insumoId: 1,
      cantidad: 0.6,
      motivo: 'Merma',
      observacion: '',
      empleadoId: 3,
    });
    peticion.flush({ id: 6, insumoId: 1, cantidad: 0.6, motivo: 'Merma' });
    responderCargaInicial();

    expect(componente.modalAbierto()).toBeFalse();
  });

  it('envía el formulario al presionar Enter', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    componente.formularioMovimiento.controls.cantidad.setValue(1);
    fixture.detectChanges();

    expect(botonRegistrar().disabled).toBeFalse();

    const formulario = (fixture.nativeElement as HTMLElement).querySelector('form');
    expect(formulario).not.toBeNull();
    formulario?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    const peticion = http.expectOne(
      (req) => req.url.endsWith('/mermas') && req.method === 'POST'
    );
    expect(peticion.request.body.cantidad).toBe(1);
    peticion.flush({ id: 7, insumoId: 1, cantidad: 1, motivo: 'Merma' });
    responderCargaInicial();

    expect(componente.modalAbierto()).toBeFalse();
    expect(componente.notificaciones.mensaje()).toBe('Salida registrada: Bife ancho crudo.');
  });

  it('mantiene el botón deshabilitado mientras el formulario sea inválido', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    fixture.detectChanges();

    expect(componente.formularioMovimiento.invalid).toBeTrue();
    expect(botonRegistrar().disabled).toBeTrue();

    componente.formularioMovimiento.controls.cantidad.setValue(2);
    fixture.detectChanges();

    expect(componente.formularioMovimiento.valid).toBeTrue();
    expect(botonRegistrar().disabled).toBeFalse();
  });

  it('deshabilita el botón mientras se procesa la petición', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    componente.formularioMovimiento.controls.cantidad.setValue(2);
    fixture.detectChanges();

    expect(botonRegistrar().disabled).toBeFalse();

    componente.registrarMovimiento();
    fixture.detectChanges();

    expect(componente.registrando()).toBeTrue();
    expect(botonRegistrar().disabled).toBeTrue();

    const peticion = http.expectOne(
      (req) => req.url.endsWith('/mermas') && req.method === 'POST'
    );
    peticion.flush({ id: 8, insumoId: 1, cantidad: 2, motivo: 'Merma' });
    responderCargaInicial();
    fixture.detectChanges();

    expect(componente.registrando()).toBeFalse();
    expect(componente.modalAbierto()).toBeFalse();
  });

  it('muestra el mensaje específico del backend ante un error 409', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    componente.formularioMovimiento.controls.cantidad.setValue(10);
    fixture.detectChanges();

    componente.registrarMovimiento();
    expect(componente.registrando()).toBeTrue();

    const peticion = http.expectOne(
      (req) => req.url.endsWith('/mermas') && req.method === 'POST'
    );
    peticion.flush(
      {
        status: 409,
        error: 'Conflict',
        mensaje: "Stock insuficiente de 'Bife ancho': disponible 5, requerido 10",
      },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    expect(componente.notificaciones.mensaje()).toContain('Stock insuficiente');
    expect(componente.notificaciones.mensaje()).not.toContain('No se pudo registrar');
    expect(componente.registrando()).toBeFalse();
    expect(botonRegistrar().disabled).toBeFalse();
    expect(componente.modalAbierto()).toBeTrue();
    expect(componente.formularioMovimiento.controls.cantidad.value).toBe(10);
  });

  it('muestra el mensaje del backend ante un error 500', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    componente.formularioMovimiento.controls.cantidad.setValue(10);
    fixture.detectChanges();

    componente.registrarMovimiento();

    const peticion = http.expectOne(
      (req) => req.url.endsWith('/mermas') && req.method === 'POST'
    );
    peticion.flush(
      { status: 500, error: 'Internal Server Error', mensaje: 'Error interno al procesar la solicitud' },
      { status: 500, statusText: 'Server Error' }
    );
    fixture.detectChanges();

    expect(componente.notificaciones.mensaje()).toContain('Error interno');
    expect(componente.notificaciones.mensaje()).not.toContain('No se pudo registrar');
    expect(componente.registrando()).toBeFalse();
    expect(componente.modalAbierto()).toBeTrue();
  });

  it('mantiene el modal abierto y los datos sin recargar cuando la petición falla', () => {
    fixture.detectChanges();
    responderCargaInicial();

    componente.abrirModal('INS-1');
    const form = componente.formularioMovimiento;
    form.controls.cantidad.setValue(10);
    form.controls.motivo.setValue('Corte');
    fixture.detectChanges();

    componente.registrarMovimiento();

    const peticion = http.expectOne(
      (req) => req.url.endsWith('/mermas') && req.method === 'POST'
    );
    peticion.flush(
      { status: 409, error: 'Conflict', mensaje: 'Stock insuficiente' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    expect(componente.modalAbierto()).toBeTrue();
    expect(form.controls.insumo.value).toBe('INS-1');
    expect(form.controls.cantidad.value).toBe(10);
    expect(form.controls.motivo.value).toBe('Corte');
    expect(componente.insumos()[0].existencia).toBe(18.6);
    expect(componente.registrando()).toBeFalse();
  });
});
