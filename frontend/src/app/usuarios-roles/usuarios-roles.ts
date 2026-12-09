import { Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { MODULOS, Modulo, PermisosService, ROLES_POR_MODULO } from '../core/permisos.service';
import { SesionService } from '../core/sesion.service';
import { RolUsuario, Usuario, UsuarioService } from '../core/usuario.service';
import { SidebarComponent } from '../shared/sidebar/sidebar.component';

export type EstadoKpi = 'terra' | 'ok' | 'info';

export interface Permiso {
  clave: string;
  label: string;
  habilitado: boolean;
}

export interface RegistroAuditoria {
  hora: string;
  usuario: string;
  accion: string;
}

type ModoModal = 'crear' | 'editar' | 'password';

interface KpiItem {
  label: string;
  value: string;
  tone: EstadoKpi;
  icon: string[];
}

const DESCRIPCIONES: Record<RolUsuario, string> = {
  MOZO: 'Gestiona mesas y comandas del salón asignado. No accede a caja, descuentos ni costos.',
  CAJERO: 'Emite boletas y notas de venta, controla la caja del turno y sus arqueos.',
  ADMINISTRADOR: 'Control total del sistema: usuarios, permisos, configuración y trazabilidad.',
};

const ETIQUETAS_MODULO: Record<Modulo, string> = {
  dashboard: 'Dashboard',
  salon: 'Salón y mesas',
  pedidos: 'Comandas y pedidos',
  caja: 'Caja y comprobantes',
  inventario: 'Inventario',
  productos: 'Productos y recetas',
  reportes: 'Reportes',
  usuarios: 'Usuarios y permisos',
};

/** Formato de teléfono que acepta el backend (RegistroUsuarioDTO). */
const TELEFONO_REGEX = /^\+?[0-9 ()-]{7,20}$/;

/** Formato de correo que valida el backend (UsuarioService.CORREO). */
const CORREO_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function valorLimpio(control: AbstractControl): string {
  return typeof control.value === 'string' ? control.value.trim() : '';
}

function requerido(): ValidatorFn {
  return (control) => (valorLimpio(control) ? null : { required: true });
}

function maxLargo(limite: number): ValidatorFn {
  return (control) => (valorLimpio(control).length > limite ? { maxlength: true } : null);
}

function correoValido(): ValidatorFn {
  return (control) => {
    const valor = valorLimpio(control);
    if (!valor || CORREO_REGEX.test(valor)) {
      return null;
    }
    return { email: true };
  };
}

function telefonoValido(): ValidatorFn {
  return (control) => {
    const valor = valorLimpio(control);
    if (!valor) {
      return null;
    }
    if (valor.length > 20) {
      return { maxlength: true };
    }
    return TELEFONO_REGEX.test(valor) ? null : { pattern: true };
  };
}

/** La confirmación debe coincidir con la contraseña (validación de grupo). */
const contrasenasCoinciden: ValidatorFn = (grupo) => {
  const password = grupo.get('password');
  const confirmar = grupo.get('confirmar');
  if (!password || !confirmar) {
    return null;
  }
  if (!password.value || !confirmar.value) {
    return null;
  }
  return password.value === confirmar.value ? null : { contrasenasNoCoinciden: true };
};

function conmutarControl(control: AbstractControl, activo: boolean): void {
  if (activo && control.disabled) {
    control.enable();
  } else if (!activo && control.enabled) {
    control.disable();
  }
}

@Component({
  selector: 'app-usuarios-roles',
  imports: [SidebarComponent, ReactiveFormsModule],
  templateUrl: './usuarios-roles.html',
  styleUrl: './usuarios-roles.css',
})
export class UsuariosRoles {
  private readonly router = inject(Router);
  private readonly sesion = inject(SesionService);
  private readonly usuariosService = inject(UsuarioService);
  private readonly permisos = inject(PermisosService);

  private avisoTimer: ReturnType<typeof setTimeout> | null = null;

  readonly sidebarOpen = signal(false);
  readonly activeSection = signal('Usuarios y roles');
  readonly dateLabel = new Date().toLocaleDateString('es-PE', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  readonly searchTerm = signal('');
  readonly usuarios = signal<Usuario[]>([]);
  readonly cargando = signal(false);
  readonly cargandoAccion = signal(false);
  readonly errorLista = signal('');

  readonly rolSeleccionado = signal<RolUsuario>('MOZO');
  readonly auditoria = signal<RegistroAuditoria[]>([]);

  readonly modalModo = signal<ModoModal | null>(null);
  readonly usuarioEditado = signal<Usuario | null>(null);

  /** Formulario reactivo único del modal: crear / editar / restablecer contraseña. */
  readonly formulario = new FormGroup(
    {
      nombre: new FormControl('', {
        nonNullable: true,
        validators: [requerido(), maxLargo(100)],
      }),
      email: new FormControl('', {
        nonNullable: true,
        validators: [requerido(), correoValido(), maxLargo(150)],
      }),
      telefono: new FormControl('', { nonNullable: true, validators: [telefonoValido()] }),
      direccion: new FormControl('', { nonNullable: true, validators: [maxLargo(255)] }),
      rol: new FormControl<RolUsuario>('MOZO', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      password: new FormControl('', {
        nonNullable: true,
        validators: [requerido(), Validators.minLength(6), Validators.maxLength(255)],
      }),
      confirmar: new FormControl('', { nonNullable: true, validators: [requerido()] }),
    },
    { validators: contrasenasCoinciden },
  );

  readonly formError = signal('');

  readonly aviso = signal('');

  readonly rolDescripcion = computed(() => DESCRIPCIONES[this.rolSeleccionado()]);

  /** Matriz real de acceso que aplica el backend (roleGuard + SecurityConfig). */
  readonly permisosDelRol = computed<Permiso[]>(() =>
    MODULOS.map((modulo) => ({
      clave: modulo,
      label: ETIQUETAS_MODULO[modulo],
      habilitado: ROLES_POR_MODULO[modulo].includes(this.rolSeleccionado()),
    })),
  );

  readonly permisosActivos = computed(
    () => this.permisosDelRol().filter((permiso) => permiso.habilitado).length,
  );

  readonly usuariosDelRol = computed(
    () => this.usuarios().filter((usuario) => usuario.rol === this.rolSeleccionado()).length,
  );

  readonly filtered = computed(() => this.usuarios());

  readonly kpis = computed<KpiItem[]>(() => {
    const lista = this.usuarios();
    const contar = (rol: RolUsuario) => lista.filter((usuario) => usuario.rol === rol).length;

    return [
      {
        label: 'Usuarios registrados',
        value: String(lista.length),
        tone: 'terra',
        icon: [
          'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
          'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
          'M22 21v-2a4 4 0 0 0-3-3.87',
          'M16 3.13a4 4 0 0 1 0 7.75',
        ],
      },
      {
        label: 'Administradores',
        value: String(contar('ADMINISTRADOR')),
        tone: 'ok',
        icon: ['M12 3l7 3v5c0 4.4-3 8.3-7 9.5-4-1.2-7-5.1-7-9.5V6z', 'M9.4 12.2l1.9 1.9 3.5-3.6'],
      },
      {
        label: 'Mozos',
        value: String(contar('MOZO')),
        tone: 'terra',
        icon: [
          'M9 4H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2',
          'M9 4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1H9z',
          'M9 11h6',
          'M9 15h4',
        ],
      },
      {
        label: 'Cajeros',
        value: String(contar('CAJERO')),
        tone: 'info',
        icon: [
          'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
          'M12 7v10',
          'M14.5 9.2c-.5-.8-1.5-1.3-2.6-1.3-1.4 0-2.5.8-2.5 1.9 0 1.2 1.1 1.7 2.5 2 1.5.3 2.6.8 2.6 2s-1.2 2-2.6 2c-1.1 0-2.1-.5-2.6-1.3',
        ],
      },
    ];
  });

  readonly kpiTone: Record<EstadoKpi, { box: string; value: string }> = {
    terra: { box: 'bg-terra-100 text-terra-600', value: 'text-terra-600' },
    ok: { box: 'bg-ok-100 text-ok-700', value: 'text-ok-700' },
    info: { box: 'bg-info-100 text-info-700', value: 'text-info-700' },
  };

  readonly rolOptions: RolUsuario[] = ['MOZO', 'CAJERO', 'ADMINISTRADOR'];

  constructor() {
    this.cargar();
  }

  // ----------------------------------------------------------------
  // Listado
  // ----------------------------------------------------------------

  cargar(buscar?: string): void {
    this.cargando.set(true);
    this.errorLista.set('');
    this.usuariosService.listar(buscar).subscribe({
      next: (lista) => {
        this.cargando.set(false);
        this.usuarios.set(lista);
      },
      error: (mensaje: string) => {
        this.cargando.set(false);
        this.errorLista.set(mensaje);
      },
    });
  }

  onSearch(event: Event): void {
    const termino = (event.target as HTMLInputElement).value;
    this.searchTerm.set(termino);
    this.cargar(termino.trim() || undefined);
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

  seleccionarUsuario(usuario: Usuario): void {
    if (usuario.rol !== this.rolSeleccionado()) {
      this.rolSeleccionado.set(usuario.rol);
    }
  }

  seleccionarRol(rol: RolUsuario): void {
    this.rolSeleccionado.set(rol);
  }

  inicialesDe(usuario: Usuario): string {
    const origen = (usuario.nombre ?? usuario.email).trim();
    return origen
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte.charAt(0).toUpperCase())
      .join('');
  }

  /** El backend rechaza que un usuario modifique su propio rol. */
  esElUsuarioActual(usuario: Usuario | null): boolean {
    return !!usuario && usuario.id === this.sesion.id();
  }

  // ----------------------------------------------------------------
  // Modal de creación
  // ----------------------------------------------------------------

  abrirCrear(): void {
    this.formulario.reset({
      nombre: '',
      email: '',
      telefono: '',
      direccion: '',
      rol: 'MOZO',
      password: '',
      confirmar: '',
    });
    this.usuarioEditado.set(null);
    this.configurarControles('crear', null);
    this.formError.set('');
    this.modalModo.set('crear');
  }

  abrirEditar(usuario: Usuario): void {
    this.formulario.reset({
      nombre: usuario.nombre ?? '',
      email: usuario.email,
      telefono: usuario.telefono ?? '',
      direccion: usuario.direccion ?? '',
      rol: usuario.rol,
      password: '',
      confirmar: '',
    });
    this.usuarioEditado.set(usuario);
    this.configurarControles('editar', usuario);
    this.formError.set('');
    this.modalModo.set('editar');
  }

  abrirPassword(usuario: Usuario): void {
    this.formulario.reset({
      nombre: '',
      email: '',
      telefono: '',
      direccion: '',
      rol: 'MOZO',
      password: '',
      confirmar: '',
    });
    this.usuarioEditado.set(usuario);
    this.configurarControles('password', usuario);
    this.formError.set('');
    this.modalModo.set('password');
  }

  /** Activa o desactiva los controles según el modo del modal. */
  private configurarControles(modo: ModoModal, usuario: Usuario | null): void {
    const controles = this.formulario.controls;
    const modoUsuario = modo === 'crear' || modo === 'editar';
    const modoPassword = modo === 'crear' || modo === 'password';

    conmutarControl(controles.nombre, modoUsuario);
    conmutarControl(controles.email, modoUsuario);
    conmutarControl(controles.telefono, modoUsuario);
    conmutarControl(controles.direccion, modoUsuario);
    conmutarControl(controles.password, modoPassword);
    conmutarControl(controles.confirmar, modoPassword);
    conmutarControl(
      controles.rol,
      modoUsuario && !(modo === 'editar' && this.esElUsuarioActual(usuario)),
    );
  }

  abrirPasswordDelEditado(): void {
    const usuario = this.usuarioEditado();
    if (usuario) {
      this.abrirPassword(usuario);
    }
  }

  cerrarModal(): void {
    this.modalModo.set(null);
    this.usuarioEditado.set(null);
    this.formError.set('');
  }

  mensajeErrorNombre(): string | null {
    const control = this.formulario.controls.nombre;
    if (!control.touched || control.valid) {
      return null;
    }
    if (control.hasError('required')) {
      return 'El nombre es obligatorio.';
    }
    return 'El nombre no puede superar los 100 caracteres.';
  }

  mensajeErrorCorreo(): string | null {
    const control = this.formulario.controls.email;
    if (!control.touched || control.valid) {
      return null;
    }
    if (control.hasError('required')) {
      return 'El correo es obligatorio.';
    }
    if (control.hasError('maxlength')) {
      return 'El correo no puede superar los 150 caracteres.';
    }
    return 'Ingresa un correo corporativo válido.';
  }

  mensajeErrorTelefono(): string | null {
    const control = this.formulario.controls.telefono;
    if (!control.touched || control.valid) {
      return null;
    }
    if (control.hasError('maxlength')) {
      return 'El teléfono no puede superar los 20 caracteres.';
    }
    return 'El teléfono debe tener entre 7 y 20 caracteres (números, espacios, guiones, paréntesis o +).';
  }

  mensajeErrorDireccion(): string | null {
    const control = this.formulario.controls.direccion;
    if (!control.touched || control.valid) {
      return null;
    }
    return 'La dirección no puede superar los 255 caracteres.';
  }

  mensajeErrorPassword(): string | null {
    const control = this.formulario.controls.password;
    if (!control.touched || control.valid) {
      return null;
    }
    if (control.hasError('required')) {
      return 'La contraseña es obligatoria.';
    }
    if (control.hasError('maxlength')) {
      return 'La contraseña no puede superar los 255 caracteres.';
    }
    return 'La contraseña debe tener al menos 6 caracteres.';
  }

  mensajeErrorConfirmar(): string | null {
    const control = this.formulario.controls.confirmar;
    if (!control.touched) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Confirma la contraseña.';
    }
    if (this.formulario.hasError('contrasenasNoCoinciden')) {
      return 'Las contraseñas no coinciden.';
    }
    return null;
  }

  guardar(): void {
    this.formulario.markAllAsTouched();

    if (this.formulario.invalid) {
      this.formError.set(this.primerErrorDeValidacion());
      return;
    }

    this.formError.set('');

    switch (this.modalModo()) {
      case 'crear':
        this.crearUsuario();
        break;
      case 'editar':
        this.editarUsuario();
        break;
      case 'password':
        this.cambiarPassword();
        break;
      default:
        break;
    }
  }

  private primerErrorDeValidacion(): string {
    const controles = this.formulario.controls;

    if (controles.nombre.invalid) {
      return 'Ingresa el nombre completo del usuario.';
    }
    if (controles.email.invalid) {
      return 'Ingresa un correo corporativo válido.';
    }
    if (controles.telefono.invalid) {
      return 'El teléfono no tiene un formato válido.';
    }
    if (controles.direccion.invalid) {
      return 'La dirección no puede superar los 255 caracteres.';
    }
    if (controles.password.invalid) {
      return controles.password.hasError('maxlength')
        ? 'La contraseña no puede superar los 255 caracteres.'
        : 'La contraseña debe tener al menos 6 caracteres.';
    }
    if (controles.confirmar.invalid) {
      return 'Confirma la contraseña.';
    }
    if (this.formulario.hasError('contrasenasNoCoinciden')) {
      return 'Las contraseñas no coinciden.';
    }
    return 'Revisa los campos marcados.';
  }

  private crearUsuario(): void {
    const valores = this.formulario.getRawValue();
    const nombre = valores.nombre.trim();
    const correo = valores.email.trim();

    this.cargandoAccion.set(true);

    this.usuariosService
      .crear({
        email: correo,
        password: valores.password,
        nombre,
        telefono: valores.telefono.trim() || null,
        direccion: valores.direccion.trim() || null,
        rol: valores.rol,
      })
      .subscribe({
        next: (usuario) => {
          this.cargandoAccion.set(false);
          this.cargar();
          this.registrarAuditoria(`Creó el usuario ${usuario.nombre ?? usuario.email}`);
          this.cerrarModal();
          this.mostrarAviso(`Usuario ${usuario.nombre ?? usuario.email} creado correctamente.`);
        },
        error: (mensaje: string) => {
          this.cargandoAccion.set(false);
          this.formError.set(mensaje);
        },
      });
  }

  private editarUsuario(): void {
    const usuario = this.usuarioEditado();
    if (!usuario) {
      return;
    }

    const valores = this.formulario.getRawValue();

    this.cargandoAccion.set(true);

    this.usuariosService
      .actualizar(usuario.id, {
        nombre: valores.nombre.trim(),
        email: valores.email.trim(),
        telefono: valores.telefono.trim() || null,
        direccion: valores.direccion.trim() || null,
      })
      .subscribe({
        next: () => {
          const rolCambiado = valores.rol !== usuario.rol && !this.esElUsuarioActual(usuario);
          if (rolCambiado) {
            this.aplicarCambioDeRol(usuario, valores.rol);
            return;
          }
          this.finalizarEdicion(usuario, 'Actualizó los datos del usuario');
        },
        error: (mensaje: string) => {
          this.cargandoAccion.set(false);
          this.formError.set(mensaje);
        },
      });
  }

  private aplicarCambioDeRol(usuario: Usuario, rol: RolUsuario): void {
    this.usuariosService.cambiarRol(usuario.id, rol).subscribe({
      next: () => {
        this.finalizarEdicion(
          usuario,
          `Cambió el rol de ${usuario.nombre ?? usuario.email} a ${rol}`,
        );
      },
      error: (mensaje: string) => {
        this.cargandoAccion.set(false);
        this.formError.set(mensaje);
      },
    });
  }

  private finalizarEdicion(usuario: Usuario, accion: string): void {
    this.cargandoAccion.set(false);
    this.cargar();
    this.registrarAuditoria(accion);
    this.cerrarModal();
    this.mostrarAviso('Usuario actualizado correctamente.');
  }

  private cambiarPassword(): void {
    const usuario = this.usuarioEditado();
    if (!usuario) {
      return;
    }

    const password = this.formulario.controls.password.value;

    this.cargandoAccion.set(true);

    this.usuariosService.cambiarPassword(usuario.id, password).subscribe({
      next: () => {
        this.cargandoAccion.set(false);
        this.registrarAuditoria(`Restableció la contraseña de ${usuario.nombre ?? usuario.email}`);
        this.cerrarModal();
        this.mostrarAviso('Contraseña actualizada correctamente.');
      },
      error: (mensaje: string) => {
        this.cargandoAccion.set(false);
        this.formError.set(mensaje);
      },
    });
  }

  // ----------------------------------------------------------------
  // Utilidades
  // ----------------------------------------------------------------

  private registrarAuditoria(accion: string): void {
    const ahora = new Date()
      .toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false })
      .replace('.', ':');

    this.auditoria.update((lista) => [
      { hora: ahora, usuario: this.sesion.email() ?? 'Sistema', accion },
      ...lista,
    ]);
  }

  private mostrarAviso(texto: string): void {
    this.aviso.set(texto);

    if (this.avisoTimer) {
      clearTimeout(this.avisoTimer);
    }

    this.avisoTimer = setTimeout(() => {
      this.aviso.set('');
      this.avisoTimer = null;
    }, 3200);
  }
}
