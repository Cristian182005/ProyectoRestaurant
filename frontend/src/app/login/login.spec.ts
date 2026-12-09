import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService, AuthResponse } from '../core/auth.service';
import { Login } from './login';

const CASOS_ROL = [
  { rol: 'ADMINISTRADOR', nombre: 'Ana Torres', legible: 'Administrador' },
  { rol: 'CAJERO', nombre: 'Rosa Huamán', legible: 'Cajero' },
  { rol: 'MOZO', nombre: 'Javier Rojas', legible: 'Mozo' },
];

function respuestaLogin(rol: string, nombre: string | null): AuthResponse {
  return {
    token: 'token-prueba',
    tipo: 'Bearer',
    email: 'usuario@elhornero.pe',
    rol,
    nombre,
    expiraEn: '2999-01-01T00:00:00.000Z',
    id: 1,
    empleadoId: null,
  };
}

describe('Login con bienvenida', () => {
  let fixture: ComponentFixture<Login>;
  let fixtureDestruido = false;
  let auth: jasmine.SpyObj<AuthService>;
  let navigate: jasmine.Spy;

  const ingresar = (resultado: AuthResponse | string): void => {
    auth.login.and.returnValue(
      typeof resultado === 'string' ? throwError(() => resultado) : of(resultado)
    );
    fixture.componentInstance.formulario.setValue({
      email: 'usuario@elhornero.pe',
      password: 'secreta123',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();
  };

  const dialogo = (): HTMLElement | null =>
    fixture.nativeElement.querySelector('[role="dialog"]');

  const textoError = (selector: string): string => {
    const elemento = fixture.nativeElement.querySelector(selector) as HTMLElement | null;
    return elemento?.textContent?.trim() ?? '';
  };

  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['login']);
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(
      Promise.resolve(true)
    );
    fixture = TestBed.createComponent(Login);
    fixtureDestruido = false;
    fixture.detectChanges();
  });

  afterEach(() => {
    if (!fixtureDestruido) {
      fixture.destroy();
      fixtureDestruido = true;
    }
  });

  for (const caso of CASOS_ROL) {
    it(`muestra la bienvenida para ${caso.legible} y navega al dashboard tras 3 segundos`, fakeAsync(() => {
      ingresar(respuestaLogin(caso.rol, caso.nombre));

      const panel = dialogo();
      expect(panel).toBeTruthy();
      expect(panel?.textContent).toContain('INVERSIONES EL HORNERO S.A.C.');
      expect(panel?.textContent).toContain(`¡Bienvenido/a, ${caso.nombre}!`);
      expect(panel?.textContent).toContain(caso.nombre);
      expect(panel?.textContent).toContain(caso.legible);
      expect(panel?.textContent).not.toContain(caso.rol);
      expect(navigate).not.toHaveBeenCalled();

      tick(2999);
      expect(navigate).not.toHaveBeenCalled();
      expect(dialogo()).toBeTruthy();

      tick(1);
      expect(fixture.componentInstance.cerrandoBienvenida()).toBeTrue();
      expect(navigate).not.toHaveBeenCalled();

      tick(250);
      fixture.detectChanges();
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith(['/dashboard']);
      expect(dialogo()).toBeNull();

      tick(5000);
      expect(navigate).toHaveBeenCalledTimes(1);
    }));
  }

  it('no muestra la bienvenida cuando el login falla', fakeAsync(() => {
    ingresar('Correo o contraseña incorrectos.');

    expect(fixture.componentInstance.errorMessage()).toBe(
      'Correo o contraseña incorrectos.'
    );
    expect(fixture.componentInstance.bienvenida()).toBeNull();
    expect(dialogo()).toBeNull();

    tick(5000);
    expect(navigate).not.toHaveBeenCalled();
  }));

  it('muestra «Usuario» cuando el backend no envía nombre, nunca el correo', fakeAsync(() => {
    ingresar(respuestaLogin('ADMINISTRADOR', null));

    const panel = dialogo();
    expect(panel).toBeTruthy();
    expect(panel?.textContent).toContain('¡Bienvenido/a, Usuario!');
    expect(panel?.textContent).toContain('Usuario');
    expect(panel?.textContent).not.toContain('usuario@elhornero.pe');
    expect(panel?.textContent).toContain('Administrador');

    tick(5000);
    expect(navigate).toHaveBeenCalledTimes(1);
  }));

  it('cancela el temporizador si el componente se destruye antes de los 3 segundos', fakeAsync(() => {
    ingresar(respuestaLogin('MOZO', 'Javier Rojas'));
    expect(fixture.componentInstance.bienvenida()).not.toBeNull();

    fixture.destroy();
    fixtureDestruido = true;

    tick(5000);
    expect(navigate).not.toHaveBeenCalled();
  }));

  it('deshabilita el botón de ingreso mientras el formulario sea inválido', () => {
    const boton = (): HTMLButtonElement => fixture.nativeElement.querySelector('button.submit');

    expect(boton().disabled).toBeTrue();

    fixture.componentInstance.formulario.setValue({
      email: 'usuario@elhornero.pe',
      password: 'secreta123',
    });
    fixture.detectChanges();

    expect(boton().disabled).toBeFalse();
  });

  it('no envía el login cuando el correo está vacío', () => {
    fixture.componentInstance.formulario.setValue({ email: '', password: 'secreta123' });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(auth.login).not.toHaveBeenCalled();
    expect(textoError('#error-email')).toContain('El correo es obligatorio.');
  });

  it('no envía el login cuando el correo tiene formato inválido', () => {
    fixture.componentInstance.formulario.setValue({
      email: 'no-es-un-correo',
      password: 'secreta123',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(auth.login).not.toHaveBeenCalled();
    expect(textoError('#error-email')).toContain('Ingresa un correo electrónico válido');
  });

  it('no envía el login cuando la contraseña está vacía', () => {
    fixture.componentInstance.formulario.setValue({
      email: 'usuario@elhornero.pe',
      password: '',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(auth.login).not.toHaveBeenCalled();
    expect(textoError('#error-password')).toContain('La contraseña es obligatoria');
  });

  it('no envía el login cuando el correo supera los 150 caracteres', () => {
    fixture.componentInstance.formulario.setValue({
      email: `${'a'.repeat(150)}@elhornero.pe`,
      password: 'secreta123',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(auth.login).not.toHaveBeenCalled();
    expect(textoError('#error-email')).toContain('150 caracteres');
  });

  it('muestra el mensaje del backend cuando las credenciales son incorrectas', () => {
    auth.login.and.returnValue(throwError(() => 'Correo o contraseña incorrectos.'));
    fixture.componentInstance.formulario.setValue({
      email: 'usuario@elhornero.pe',
      password: 'incorrecta',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.error')?.textContent).toContain(
      'Correo o contraseña incorrectos.'
    );
    expect(fixture.componentInstance.bienvenida()).toBeNull();
    expect(dialogo()).toBeNull();
  });

  it('autentica con credenciales correctas, recorta el correo y muestra la bienvenida', () => {
    auth.login.and.returnValue(of(respuestaLogin('ADMINISTRADOR', 'Ana Torres')));
    fixture.componentInstance.formulario.setValue({
      email: '  usuario@elhornero.pe  ',
      password: 'secreta123',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(auth.login).toHaveBeenCalledWith('usuario@elhornero.pe', 'secreta123', true);
    expect(fixture.componentInstance.bienvenida()).not.toBeNull();
    expect(dialogo()).toBeTruthy();
  });

  it('permite enviar el formulario presionando Enter', () => {
    auth.login.and.returnValue(of(respuestaLogin('CAJERO', 'Rosa Huamán')));
    fixture.componentInstance.formulario.setValue({
      email: 'usuario@elhornero.pe',
      password: 'secreta123',
    });
    fixture.detectChanges();

    const formulario: HTMLFormElement = fixture.nativeElement.querySelector('form');
    formulario.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(auth.login).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.bienvenida()).not.toBeNull();
  });
});
