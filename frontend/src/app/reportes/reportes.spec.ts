import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Reportes } from './reportes';

describe('Reportes', () => {
  let fixture: ComponentFixture<Reportes>;
  let componente: Reportes;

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

  const enviarFormulario = (): void => {
    const form = elemento('form');
    if (!form) {
      throw new Error('No se encontró el formulario de filtros');
    }
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Reportes],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(Reportes);
    componente = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renderiza los cuatro filtros del reporte', () => {
    expect(elemento('#rep-desde')).not.toBeNull();
    expect(elemento('#rep-hasta')).not.toBeNull();
    expect(elemento('#rep-sucursal')).not.toBeNull();
    expect(elemento('#rep-turno')).not.toBeNull();
    expect(elemento('label[for="rep-desde"]')).not.toBeNull();
    expect(elemento('label[for="rep-hasta"]')).not.toBeNull();
    expect(elemento('label[for="rep-sucursal"]')).not.toBeNull();
    expect(elemento('label[for="rep-turno"]')).not.toBeNull();
    expect(errorFechas()).toBeNull();
  });

  it('mantiene los valores predeterminados y los cálculos simulados', () => {
    expect((elemento('#rep-desde') as HTMLInputElement).value).toBe('2026-10-01');
    expect((elemento('#rep-hasta') as HTMLInputElement).value).toBe('2026-10-01');
    expect((elemento('#rep-sucursal') as HTMLSelectElement).value).toBe(
      'Chorrillos - Principal'
    );
    expect((elemento('#rep-turno') as HTMLSelectElement).value).toBe('Todos los turnos');
    expect(componente.aplicado()).toEqual({
      desde: '2026-10-01',
      hasta: '2026-10-01',
      sucursal: 'Chorrillos - Principal',
      turno: 'Todos los turnos',
    });
    expect(componente.horas().length).toBe(12);
    expect(componente.ventasNetas()).toBe(18460);
  });

  it('muestra el mensaje de fechas obligatorias al aplicar con fechas vacías', () => {
    componente.formularioFiltros.controls.desde.setValue('');
    componente.formularioFiltros.controls.hasta.setValue('');
    botonAplicar().click();
    fixture.detectChanges();

    expect(errorFechas()?.textContent).toContain('Selecciona las fechas Desde y Hasta.');
    expect(componente.enviado()).toBeTrue();
    expect(componente.aplicado().desde).toBe('2026-10-01');
    expect(componente.aviso()).toBe('');
  });

  it('rechaza un rango invertido sin aplicar el reporte', () => {
    componente.formularioFiltros.controls.desde.setValue('2026-10-05');
    componente.formularioFiltros.controls.hasta.setValue('2026-10-01');
    botonAplicar().click();
    fixture.detectChanges();

    expect(errorFechas()?.textContent).toContain(
      'La fecha "Desde" no puede ser posterior a la fecha "Hasta".'
    );
    expect(componente.aplicado().hasta).toBe('2026-10-01');
    expect(componente.ventasNetas()).toBe(18460);
    expect(componente.aviso()).toBe('');
  });

  it('oculta el mensaje de fechas al corregir el formulario', () => {
    componente.formularioFiltros.controls.hasta.setValue('');
    botonAplicar().click();
    fixture.detectChanges();
    expect(errorFechas()).not.toBeNull();

    componente.formularioFiltros.controls.hasta.setValue('2026-10-01');
    fixture.detectChanges();
    expect(errorFechas()).toBeNull();
  });

  it('no actualiza los datos hasta pulsar Aplicar', () => {
    expect(componente.horas().length).toBe(12);

    componente.formularioFiltros.controls.turno.setValue('Mañana');
    fixture.detectChanges();

    expect(componente.aplicado().turno).toBe('Todos los turnos');
    expect(componente.horas().length).toBe(12);

    botonAplicar().click();
    fixture.detectChanges();

    expect(componente.aplicado().turno).toBe('Mañana');
    expect(componente.horas().length).toBe(4);
  });

  it('aplica un rango válido y muestra el aviso de éxito', () => {
    componente.formularioFiltros.controls.hasta.setValue('2026-10-03');
    botonAplicar().click();
    fixture.detectChanges();

    expect(componente.aplicado()).toEqual({
      desde: '2026-10-01',
      hasta: '2026-10-03',
      sucursal: 'Chorrillos - Principal',
      turno: 'Todos los turnos',
    });
    expect(errorFechas()).toBeNull();
    expect(componente.aviso()).toContain('Reporte actualizado');
    expect(componente.ventasNetas()).toBe(55380);
  });

  it('recorta la serie de ventas según el filtro de turno', () => {
    componente.formularioFiltros.controls.turno.setValue('Mañana');
    botonAplicar().click();
    fixture.detectChanges();

    expect(componente.horas().length).toBe(4);
    expect(componente.horas()[0].label).toBe('12h');
    expect(componente.horas()[3].label).toBe('15h');
    expect(componente.ventasNetas()).toBe(3640);
  });

  it('ajusta los montos según el filtro de sucursal', () => {
    const base = componente.ventasNetas();
    componente.formularioFiltros.controls.sucursal.setValue('Surco - Miraflores');
    botonAplicar().click();
    fixture.detectChanges();

    expect(componente.aplicado().sucursal).toBe('Surco - Miraflores');
    expect(componente.ventasNetas()).toBeLessThan(base);
  });

  it('envía el formulario con el botón Aplicar', () => {
    componente.formularioFiltros.controls.turno.setValue('Noche');
    botonAplicar().click();
    fixture.detectChanges();

    expect(componente.aplicado().turno).toBe('Noche');
    expect(componente.aviso()).toContain('Reporte actualizado');
  });

  it('envía el formulario al presionar Enter', () => {
    componente.formularioFiltros.controls.hasta.setValue('2026-10-02');
    enviarFormulario();

    expect(componente.aplicado().hasta).toBe('2026-10-02');
    expect(componente.aviso()).toContain('Reporte actualizado');
  });

  it('exporta el CSV con los filtros aplicados', () => {
    const crearBlob = spyOn(URL, 'createObjectURL').and.returnValue('blob:csv');
    const revocarBlob = spyOn(URL, 'revokeObjectURL');
    const clic = spyOn(HTMLAnchorElement.prototype, 'click');

    componente.exportarExcel();

    expect(crearBlob).toHaveBeenCalled();
    expect(revocarBlob).toHaveBeenCalled();
    expect(clic).toHaveBeenCalled();
    expect(componente.aviso()).toBe('Exportadas 9 filas a CSV.');
  });

  it('informa que el PDF estará disponible próximamente', () => {
    botonPorTexto('Exportar PDF').click();
    fixture.detectChanges();

    expect(componente.aviso()).toBe(
      'La exportación a PDF estará disponible próximamente.'
    );
  });

  it('limpia el temporizador del aviso al destruir el componente', fakeAsync(() => {
    componente.exportarPdf();
    expect(componente.aviso()).not.toBe('');

    fixture.destroy();
    tick(4000);

    expect(componente.aviso()).toBe(
      'La exportación a PDF estará disponible próximamente.'
    );
  }));
});
