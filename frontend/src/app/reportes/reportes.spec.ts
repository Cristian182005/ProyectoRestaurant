import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Reportes } from './reportes';
import { ReporteVentas } from '../core/reporte.service';

const REPORTE: ReporteVentas = {
  desde: '2026-12-04',
  hasta: '2026-12-10',
  ventasNetas: 18460,
  comprobantes: 144,
  ticketPromedio: 128.19,
  costoInsumos: 7020,
  utilidadBruta: 11440,
  boletas: 132,
  facturas: 12,
  ventasPorHora: [
    { hora: 12, total: 620 },
    { hora: 13, total: 980 },
    { hora: 14, total: 1150 },
    { hora: 15, total: 890 },
    { hora: 16, total: 1320 },
    { hora: 17, total: 1540 },
    { hora: 18, total: 1980 },
    { hora: 19, total: 2450 },
    { hora: 20, total: 3620 },
    { hora: 21, total: 2180 },
    { hora: 22, total: 1290 },
    { hora: 23, total: 440 },
  ],
  porTipoPago: [
    { tipoPago: 'TARJETA', total: 8739, comprobantes: 68 },
    { tipoPago: 'EFECTIVO', total: 5216, comprobantes: 47 },
    { tipoPago: 'YAPE', total: 4505, comprobantes: 29 },
  ],
  topPlatos: [
    { id: 1, nombre: 'Lomo Saltado', unidades: 32, venta: 1216, costo: 402.4, margen: 66.9 },
    { id: 2, nombre: 'Ceviche Clasico', unidades: 21, venta: 672, costo: 180.6, margen: 73.1 },
  ],
};

const REPORTE_VACIO: ReporteVentas = {
  desde: '2026-12-04',
  hasta: '2026-12-10',
  ventasNetas: 0,
  comprobantes: 0,
  ticketPromedio: 0,
  costoInsumos: 0,
  utilidadBruta: 0,
  boletas: 0,
  facturas: 0,
  ventasPorHora: [],
  porTipoPago: [],
  topPlatos: [],
};

describe('Reportes', () => {
  let fixture: ComponentFixture<Reportes>;
  let componente: Reportes;
  let http: HttpTestingController;

  const elemento = (selector: string): Element | null =>
    (fixture.nativeElement as HTMLElement).querySelector(selector);

  const botonAplicar = (): HTMLButtonElement => {
    const boton = elemento('button[type="submit"]');
    if (!(boton instanceof HTMLButtonElement)) {
      throw new Error('No se encontró el botón Aplicar');
    }
    return boton;
  };

  const botonPorTexto = (texto: string): HTMLButtonElement => {
    const botones = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button')
    );
    const boton = botones.find((item) => item.textContent?.includes(texto));
    if (!boton) {
      throw new Error(`No se encontró el botón ${texto}`);
    }
    return boton;
  };

  const errorFechas = (): Element | null => elemento('#error-fechas');

  const responderReporte = (dato: ReporteVentas = REPORTE): void => {
    http
      .expectOne((req) => req.url.endsWith('/comprobantes/reporte') && req.method === 'GET')
      .flush(dato);
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Reportes],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(Reportes);
    componente = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    // aplica los inputs del template (formGroup) antes de cualquier interacción
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  it('solo muestra los filtros de fechas', () => {
    responderReporte();
    fixture.detectChanges();

    expect(elemento('#rep-desde')).not.toBeNull();
    expect(elemento('#rep-hasta')).not.toBeNull();
    expect(elemento('label[for="rep-desde"]')).not.toBeNull();
    expect(elemento('label[for="rep-hasta"]')).not.toBeNull();
    expect(elemento('#rep-sucursal')).toBeNull();
    expect(elemento('#rep-turno')).toBeNull();
    expect(errorFechas()).toBeNull();
  });

  it('carga el reporte del rango por defecto y renderiza sus datos', () => {
    responderReporte();
    fixture.detectChanges();

    expect(componente.ventasNetas()).toBe(18460);
    expect(componente.comprobantes()).toBe(144);
    expect(componente.costoInsumos()).toBe(7020);
    expect(componente.utilidadBruta()).toBe(11440);
    expect(componente.boletas()).toBe(132);
    expect(componente.facturas()).toBe(12);
    expect(componente.horas().length).toBe(12);
    expect(componente.topPlatos().length).toBe(2);

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Lomo Saltado');
    expect(texto).toContain('S/ 18,460');
  });

  it('muestra el estado vacío cuando el rango no tiene ventas', () => {
    responderReporte(REPORTE_VACIO);
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Sin ventas en el rango seleccionado.');
    expect(componente.kpis()[0].detail).toBe('Sin ventas en el rango');
    expect(componente.metodos().length).toBe(0);
  });

  it('muestra el mensaje de fechas obligatorias al aplicar con fechas vacías', () => {
    responderReporte();
    const aplicadoAntes = { ...componente.aplicado() };

    componente.formularioFiltros.controls.desde.setValue('');
    componente.formularioFiltros.controls.hasta.setValue('');
    botonAplicar().click();
    fixture.detectChanges();

    expect(errorFechas()?.textContent).toContain('Selecciona las fechas Desde y Hasta.');
    expect(componente.enviado()).toBeTrue();
    expect(componente.aplicado()).toEqual(aplicadoAntes);
    expect(componente.aviso()).toBe('');
  });

  it('rechaza un rango invertido sin aplicar el reporte', () => {
    responderReporte();
    const aplicadoAntes = { ...componente.aplicado() };

    componente.formularioFiltros.controls.desde.setValue('2026-12-10');
    componente.formularioFiltros.controls.hasta.setValue('2026-12-01');
    botonAplicar().click();
    fixture.detectChanges();

    expect(errorFechas()?.textContent).toContain(
      'La fecha "Desde" no puede ser posterior a la fecha "Hasta".'
    );
    expect(componente.aplicado()).toEqual(aplicadoAntes);
    expect(componente.aviso()).toBe('');
  });

  it('oculta el mensaje de fechas al corregir el formulario', () => {
    responderReporte();

    componente.formularioFiltros.controls.hasta.setValue('');
    botonAplicar().click();
    fixture.detectChanges();
    expect(errorFechas()).not.toBeNull();

    componente.formularioFiltros.controls.hasta.setValue(componente.aplicado().hasta);
    fixture.detectChanges();
    expect(errorFechas()).toBeNull();
  });

  it('no actualiza los datos hasta pulsar Aplicar', () => {
    responderReporte();
    const aplicadoAntes = { ...componente.aplicado() };

    componente.formularioFiltros.controls.hasta.setValue('2099-01-01');
    fixture.detectChanges();

    expect(componente.aplicado()).toEqual(aplicadoAntes);
    expect(componente.ventasNetas()).toBe(18460);

    botonAplicar().click();
    responderReporte({ ...REPORTE, ventasNetas: 55380 });
    fixture.detectChanges();

    expect(componente.aplicado().hasta).toBe('2099-01-01');
    expect(componente.ventasNetas()).toBe(55380);
  });

  it('aplica un rango válido, pide el reporte y muestra el aviso', () => {
    responderReporte();

    componente.formularioFiltros.controls.hasta.setValue('2099-01-05');
    botonAplicar().click();

    const peticion = http.expectOne(
      (req) => req.url.endsWith('/comprobantes/reporte') && req.method === 'GET'
    );
    expect(peticion.request.params.get('hasta')).toBe('2099-01-05');
    expect(peticion.request.params.get('desde')).toBe(componente.aplicado().desde);
    peticion.flush(REPORTE);
    fixture.detectChanges();

    expect(errorFechas()).toBeNull();
    expect(componente.aviso()).toContain('Reporte actualizado');
  });

  it('presenta la ventana de horas del restaurante con la respuesta del backend', () => {
    responderReporte({ ...REPORTE, ventasPorHora: [{ hora: 12, total: 100 }] });
    fixture.detectChanges();

    expect(componente.horas().length).toBe(12);
    expect(componente.horas()[0].label).toBe('12h');
    expect(componente.horas()[0].valor).toBe(100);
    expect(componente.horas()[1].valor).toBe(0);
    expect(componente.pico().hora).toBe('12:00');
    expect(componente.maxHora()).toBe(100);
  });

  it('lista los métodos de pago reales con sus porcentajes', () => {
    responderReporte();

    expect(componente.metodos().length).toBe(3);
    expect(componente.metodos()[0].nombre).toBe('Tarjeta');
    expect(componente.metodos()[0].monto).toBe(8739);
    expect(componente.metodos()[0].pct).toBe(47.3);
  });

  it('exporta el CSV con los filtros aplicados', () => {
    responderReporte();
    const crearBlob = spyOn(URL, 'createObjectURL').and.returnValue('blob:csv');
    const revocarBlob = spyOn(URL, 'revokeObjectURL');
    const clic = spyOn(HTMLAnchorElement.prototype, 'click');

    componente.exportarExcel();

    expect(crearBlob).toHaveBeenCalled();
    expect(revocarBlob).toHaveBeenCalled();
    expect(clic).toHaveBeenCalled();
    expect(componente.aviso()).toBe('Exportadas 2 filas a CSV.');
  });

  it('informa que el PDF estará disponible próximamente', () => {
    responderReporte();
    botonPorTexto('Exportar PDF').click();
    fixture.detectChanges();

    expect(componente.aviso()).toBe(
      'La exportación a PDF estará disponible próximamente.'
    );
  });

  it('limpia el temporizador del aviso al destruir el componente', fakeAsync(() => {
    responderReporte();
    componente.exportarPdf();
    expect(componente.aviso()).not.toBe('');

    fixture.destroy();
    tick(4000);

    expect(componente.aviso()).toBe(
      'La exportación a PDF estará disponible próximamente.'
    );
  }));
});
