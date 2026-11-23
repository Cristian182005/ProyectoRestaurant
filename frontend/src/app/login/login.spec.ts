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
    fixture.componentInstance.email.set('usuario@elhornero.pe');
    fixture.componentInstance.password.set('secreta123');
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();
  };

  const dialogo = (): HTMLElement | null =>
    fixture.nativeElement.querySelector('[role="dialog"]');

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
});
