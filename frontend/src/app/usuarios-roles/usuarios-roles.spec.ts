import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { Usuario, UsuarioService } from '../core/usuario.service';
import { UsuariosRoles } from './usuarios-roles';

const USUARIOS: Usuario[] = [
  {
    id: 1,
    nombre: 'Lucía Mendoza',
    email: 'lucia.mendoza@elhornero.pe',
    rol: 'ADMINISTRADOR',
    telefono: '999111222',
    direccion: 'Av. Lima 123',
  },
  {
    id: 2,
    nombre: 'Rosa Huamán',
    email: 'rosa.huaman@elhornero.pe',
    rol: 'CAJERO',
    telefono: '999222333',
    direccion: 'Jr. Piura 456',
  },
  {
    id: 3,
    nombre: 'Javier Rojas',
    email: 'javier.rojas@elhornero.pe',
    rol: 'MOZO',
    telefono: '999333444',
    direccion: 'Av. Sol 789',
  },
  {
    id: 4,
    nombre: 'Mariela Díaz',
    email: 'mariela.diaz@elhornero.pe',
    rol: 'MOZO',
    telefono: '999444555',
    direccion: 'Av. Norte 321',
  },
  {
    id: 5,
    nombre: 'Carlos Soto',
    email: 'carlos.soto@elhornero.pe',
    rol: 'MOZO',
    telefono: '999555666',
    direccion: 'Jr. Sur 654',
  },
  {
    id: 6,
    nombre: 'Diego Salazar',
    email: 'diego.salazar@elhornero.pe',
    rol: 'CAJERO',
    telefono: '999666777',
    direccion: 'Av. Este 987',
  },
];

describe('UsuariosRoles', () => {
  let service: jasmine.SpyObj<UsuarioService>;

  const textoError = (fixture: ComponentFixture<UsuariosRoles>, id: string): string => {
    const elemento = (fixture.nativeElement as HTMLElement).querySelector(`#${id}`);
    return elemento?.textContent?.trim() ?? '';
  };

  const botonGuardar = (fixture: ComponentFixture<UsuariosRoles>): HTMLButtonElement | null => {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[type="submit"]',
    );
  };

  const llenarFormularioCrear = (component: UsuariosRoles): void => {
    component.formulario.setValue({
      nombre: 'Ana Torres',
      email: 'ana.torres@elhornero.pe',
      telefono: '',
      direccion: '',
      rol: 'CAJERO',
      password: 'secreta123',
      confirmar: 'secreta123',
    });
  };

  beforeEach(async () => {
    service = jasmine.createSpyObj<UsuarioService>('UsuarioService', [
      'listar',
      'obtener',
      'crear',
      'actualizar',
      'cambiarRol',
      'cambiarPassword',
    ]);
    service.listar.and.callFake((buscar?: string) => {
      const termino = (buscar ?? '').trim().toLowerCase();
      if (!termino) {
        return of(USUARIOS);
      }
      return of(
        USUARIOS.filter(
          (usuario) =>
            (usuario.nombre ?? '').toLowerCase().includes(termino) ||
            usuario.email.toLowerCase().includes(termino),
        ),
      );
    });
    service.crear.and.returnValue(of(USUARIOS[0]));
    service.actualizar.and.returnValue(of(USUARIOS[0]));
    service.cambiarRol.and.returnValue(of(USUARIOS[0]));
    service.cambiarPassword.and.returnValue(of(USUARIOS[0]));

    await TestBed.configureTestingModule({
      imports: [UsuariosRoles],
      providers: [{ provide: UsuarioService, useValue: service }],
    }).compileComponents();
  });

  it('should create the users and roles view', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the header, the KPI cards and the users loaded from the backend', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('Usuarios y roles');
    expect(compiled.textContent).toContain('Control de accesos, permisos y trazabilidad');
    expect(compiled.textContent).toContain('Usuarios registrados');
    expect(compiled.querySelectorAll('tbody tr').length).toBe(6);
    expect(compiled.textContent).toContain('Lucía Mendoza');
    expect(compiled.textContent).toContain('lucia.mendoza@elhornero.pe');
    expect(service.listar).toHaveBeenCalled();
  });

  it('should not show fictitious states or last access anymore', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).not.toContain('ACTIVO');
    expect(compiled.textContent).not.toContain('SUSPENDIDO');
    expect(compiled.textContent).not.toContain('Último acceso');
    expect(compiled.querySelectorAll('thead th').length).toBe(4);
  });

  it('should expose the KPI values 6, 1, 3 and 2', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const valores = component.kpis().map((kpi) => kpi.value);
    expect(valores).toEqual(['6', '1', '3', '2']);
  });

  it('should ask the backend to search rows by term', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    service.listar.calls.reset();

    component.onSearch({ target: { value: 'diego' } } as unknown as Event);
    fixture.detectChanges();

    expect(service.listar).toHaveBeenCalledWith('diego');
    const compiled = fixture.nativeElement as HTMLElement;
    const rows = compiled.querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('Diego Salazar');
  });

  it('should switch the selected role when a user row is selected', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.rolSeleccionado()).toBe('MOZO');
    expect(component.usuariosDelRol()).toBe(3);

    component.seleccionarUsuario(component.usuarios()[0]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.rolSeleccionado()).toBe('ADMINISTRADOR');
    expect(component.usuariosDelRol()).toBe(1);
    expect(compiled.textContent).toContain('Control total del sistema');
  });

  it('should start with the MOZO permissions aligned to the access matrix', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.permisosDelRol().length).toBe(8);
    expect(component.permisosActivos()).toBe(4);
    expect(
      component
        .permisosDelRol()
        .filter((permiso) => permiso.habilitado)
        .map((p) => p.clave),
    ).toEqual(['dashboard', 'salon', 'pedidos', 'productos']);
  });

  it('should create a new user through the backend service', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirCrear();
    llenarFormularioCrear(component);
    component.guardar();
    fixture.detectChanges();

    expect(service.crear).toHaveBeenCalledWith({
      email: 'ana.torres@elhornero.pe',
      password: 'secreta123',
      nombre: 'Ana Torres',
      telefono: null,
      direccion: null,
      rol: 'CAJERO',
    });
    expect(component.modalModo()).toBeNull();
    expect(component.auditoria()[0].accion).toContain('Creó el usuario');
  });

  it('should validate the new user form before calling the backend', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirCrear();
    component.guardar();
    expect(component.formError()).toContain('nombre completo');

    component.formulario.controls.nombre.setValue('Ana Torres');
    component.guardar();
    expect(component.formError()).toContain('correo corporativo');

    component.formulario.controls.email.setValue('ana.torres@elhornero.pe');
    component.guardar();
    expect(component.formError()).toContain('al menos 6 caracteres');

    expect(service.crear).not.toHaveBeenCalled();
    expect(component.modalModo()).toBe('crear');
  });

  it('should edit a user and report validation errors from the backend', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirEditar(USUARIOS[1]);
    expect(component.formulario.controls.email.value).toBe('rosa.huaman@elhornero.pe');
    expect(component.formulario.getRawValue().rol).toBe('CAJERO');

    component.formulario.controls.nombre.setValue('Rosa Huamán Vargas');
    component.guardar();
    fixture.detectChanges();

    expect(service.actualizar).toHaveBeenCalledWith(2, {
      nombre: 'Rosa Huamán Vargas',
      email: 'rosa.huaman@elhornero.pe',
      telefono: '999222333',
      direccion: 'Jr. Piura 456',
    });
    expect(component.modalModo()).toBeNull();
  });

  it('should open the password modal and send the new password', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirPassword(USUARIOS[2]);
    component.formulario.controls.password.setValue('nuevaClave123');
    component.formulario.controls.confirmar.setValue('nuevaClave123');
    component.guardar();
    fixture.detectChanges();

    expect(service.cambiarPassword).toHaveBeenCalledWith(3, 'nuevaClave123');
    expect(component.modalModo()).toBeNull();
    expect(component.auditoria()[0].accion).toContain('Restableció la contraseña');
  });

  it('crea un usuario con teléfono y dirección válidos', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirCrear();
    component.formulario.setValue({
      nombre: 'Ana Torres',
      email: 'ana.torres@elhornero.pe',
      telefono: '999 888 777',
      direccion: 'Av. El Hornero 123',
      rol: 'CAJERO',
      password: 'secreta123',
      confirmar: 'secreta123',
    });
    component.guardar();
    fixture.detectChanges();

    expect(service.crear).toHaveBeenCalledWith({
      email: 'ana.torres@elhornero.pe',
      password: 'secreta123',
      nombre: 'Ana Torres',
      telefono: '999 888 777',
      direccion: 'Av. El Hornero 123',
      rol: 'CAJERO',
    });
    expect(component.modalModo()).toBeNull();
    expect(component.aviso()).toContain('creado correctamente');
  });

  it('muestra errores por campo y no envía el formulario vacío', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirCrear();
    component.guardar();
    fixture.detectChanges();

    expect(service.crear).not.toHaveBeenCalled();
    expect(textoError(fixture, 'error-nombre')).toContain('El nombre es obligatorio');
    expect(textoError(fixture, 'error-correo')).toContain('El correo es obligatorio');
    expect(component.formError()).toContain('nombre completo');
  });

  it('rechaza un correo con formato inválido', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirCrear();
    component.formulario.controls.nombre.setValue('Ana Torres');
    component.formulario.controls.email.setValue('no-es-un-correo');
    component.formulario.controls.password.setValue('secreta123');
    component.formulario.controls.confirmar.setValue('secreta123');
    component.guardar();
    fixture.detectChanges();

    expect(service.crear).not.toHaveBeenCalled();
    expect(textoError(fixture, 'error-correo')).toContain('correo corporativo válido');
  });

  it('valida las longitudes máximas de nombre, correo y dirección', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirCrear();
    component.formulario.controls.nombre.setValue('a'.repeat(101));
    component.formulario.controls.email.setValue(`${'a'.repeat(150)}@elhornero.pe`);
    component.formulario.controls.direccion.setValue('d'.repeat(256));
    component.guardar();
    fixture.detectChanges();

    expect(service.crear).not.toHaveBeenCalled();
    expect(textoError(fixture, 'error-nombre')).toContain('100 caracteres');
    expect(textoError(fixture, 'error-correo')).toContain('150 caracteres');
    expect(textoError(fixture, 'error-direccion')).toContain('255 caracteres');
  });

  it('rechaza un teléfono con formato no válido', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirCrear();
    component.formulario.controls.nombre.setValue('Ana Torres');
    component.formulario.controls.email.setValue('ana.torres@elhornero.pe');
    component.formulario.controls.telefono.setValue('abc');
    component.formulario.controls.password.setValue('secreta123');
    component.formulario.controls.confirmar.setValue('secreta123');
    component.guardar();
    fixture.detectChanges();

    expect(service.crear).not.toHaveBeenCalled();
    expect(textoError(fixture, 'error-telefono')).toContain('7 y 20');
  });

  it('no guarda cuando las contraseñas no coinciden', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirCrear();
    component.formulario.controls.nombre.setValue('Ana Torres');
    component.formulario.controls.email.setValue('ana.torres@elhornero.pe');
    component.formulario.controls.password.setValue('secreta123');
    component.formulario.controls.confirmar.setValue('otraClave456');
    component.guardar();
    fixture.detectChanges();

    expect(service.crear).not.toHaveBeenCalled();
    expect(textoError(fixture, 'error-confirmar')).toContain('no coinciden');
    expect(component.formError()).toContain('no coinciden');
  });

  it('cambia el rol de un usuario a través del backend', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirEditar(USUARIOS[1]);
    component.formulario.controls.rol.setValue('MOZO');
    component.guardar();
    fixture.detectChanges();

    expect(service.actualizar).toHaveBeenCalledWith(2, {
      nombre: 'Rosa Huamán',
      email: 'rosa.huaman@elhornero.pe',
      telefono: '999222333',
      direccion: 'Jr. Piura 456',
    });
    expect(service.cambiarRol).toHaveBeenCalledWith(2, 'MOZO');
    expect(component.auditoria()[0].accion).toContain('Cambió el rol');
    expect(component.modalModo()).toBeNull();
  });

  it('muestra el error devuelto por el backend al crear un usuario', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    service.crear.and.returnValue(throwError(() => 'Ya existe un usuario con el correo'));
    component.abrirCrear();
    llenarFormularioCrear(component);
    component.guardar();
    fixture.detectChanges();

    expect(component.formError()).toContain('Ya existe un usuario');
    expect(component.modalModo()).toBe('crear');
    expect(component.cargandoAccion()).toBeFalse();
  });

  it('permite guardar el formulario presionando Enter', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirCrear();
    llenarFormularioCrear(component);
    fixture.detectChanges();

    const formulario = (fixture.nativeElement as HTMLElement).querySelector<HTMLFormElement>(
      '.usuarios-roles-modal',
    );
    expect(formulario).not.toBeNull();
    formulario?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(service.crear).toHaveBeenCalledTimes(1);
    expect(component.modalModo()).toBeNull();
  });

  it('deshabilita el botón mientras el formulario sea inválido o esté procesando', () => {
    const fixture = TestBed.createComponent(UsuariosRoles);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.abrirCrear();
    fixture.detectChanges();
    expect(botonGuardar(fixture)?.disabled).toBeTrue();

    llenarFormularioCrear(component);
    fixture.detectChanges();
    expect(botonGuardar(fixture)?.disabled).toBeFalse();

    const pendiente = new Subject<Usuario>();
    service.crear.and.returnValue(pendiente);
    component.guardar();
    fixture.detectChanges();
    expect(botonGuardar(fixture)?.disabled).toBeTrue();

    pendiente.next(USUARIOS[0]);
    pendiente.complete();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]')).toBeNull();
  });
});
