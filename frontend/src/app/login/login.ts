import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, AuthResponse } from '../core/auth.service';

interface Bienvenida {
  nombre: string;
  rol: string;
}

const DURACION_BIENVENIDA_MS = 3000;
const DURACION_SALIDA_MS = 250;

const ROLES_LEGIBLES: Record<string, string> = {
  ADMINISTRADOR: 'Administrador',
  CAJERO: 'Cajero',
  MOZO: 'Mozo',
};

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login implements OnDestroy {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly email = signal('');
  readonly password = signal('');
  readonly rememberMe = signal(true);
  readonly showPassword = signal(false);
  readonly cargando = signal(false);
  readonly errorMessage = signal('');
  readonly aviso = signal('');

  readonly bienvenida = signal<Bienvenida | null>(null);
  readonly cerrandoBienvenida = signal(false);

  private temporizadorBienvenida?: ReturnType<typeof setTimeout>;
  private navegoAlDashboard = false;

  onSubmit(): void {
    const email = this.email().trim();
    const password = this.password();

    if (!email || !password) {
      this.errorMessage.set('Ingresa tu correo y contraseña para continuar.');
      return;
    }

    this.errorMessage.set('');
    this.aviso.set('');
    this.cargando.set(true);

    this.auth.login(email, password, this.rememberMe()).subscribe({
      next: (respuesta) => {
        this.cargando.set(false);
        this.mostrarBienvenida(respuesta);
      },
      error: (mensaje: string) => {
        this.cargando.set(false);
        this.errorMessage.set(mensaje);
      },
    });
  }

  onRecover(): void {
    this.aviso.set('La recuperación de acceso estará disponible próximamente.');
    this.errorMessage.set('');
  }

  ngOnDestroy(): void {
    this.limpiarTemporizador();
  }

  private mostrarBienvenida(respuesta: AuthResponse): void {
    if (this.bienvenida() || this.navegoAlDashboard) {
      return;
    }
    const nombre = (respuesta.nombre ?? '').trim() || respuesta.email;
    this.bienvenida.set({
      nombre,
      rol: ROLES_LEGIBLES[respuesta.rol] ?? respuesta.rol,
    });
    this.temporizadorBienvenida = setTimeout(
      () => this.iniciarSalida(),
      DURACION_BIENVENIDA_MS
    );
  }

  private iniciarSalida(): void {
    if (this.navegoAlDashboard || this.cerrandoBienvenida()) {
      return;
    }
    this.cerrandoBienvenida.set(true);
    this.temporizadorBienvenida = setTimeout(
      () => this.finalizarBienvenida(),
      DURACION_SALIDA_MS
    );
  }

  private finalizarBienvenida(): void {
    if (this.navegoAlDashboard) {
      return;
    }
    this.navegoAlDashboard = true;
    this.bienvenida.set(null);
    this.cerrandoBienvenida.set(false);
    this.temporizadorBienvenida = undefined;
    void this.router.navigate(['/dashboard']);
  }

  private limpiarTemporizador(): void {
    if (this.temporizadorBienvenida !== undefined) {
      clearTimeout(this.temporizadorBienvenida);
      this.temporizadorBienvenida = undefined;
    }
  }
}
