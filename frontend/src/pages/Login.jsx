import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Icono from '../components/Icono.jsx';
import PanelCartografico from '../components/PanelCartografico.jsx';

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validar(modo, { nombre, email, password }) {
  const e = {};
  if (modo === 'registro' && (nombre.trim().length < 2 || nombre.trim().length > 60)) e.nombre = 'El nombre debe tener de 2 a 60 caracteres';
  if (!RE_EMAIL.test(email.trim())) e.email = 'Escribe un email válido';
  if (modo === 'registro') {
    if (password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      e.password = 'De 8 a 72 caracteres, con al menos una letra y un número';
    }
  } else if (!password) e.password = 'Escribe tu contraseña';
  return e;
}

export default function Login() {
  const { usuario, iniciarSesion, registrar } = useAuth();
  const navegar = useNavigate();
  const { state } = useLocation();
  const [modo, setModo] = useState('login');
  const [form, setForm] = useState({ nombre: '', email: '', password: '' });
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [verPassword, setVerPassword] = useState(false);

  if (usuario) return <Navigate to={state?.desde || '/'} replace />;

  const cambiar = (campo) => (ev) => setForm((f) => ({ ...f, [campo]: ev.target.value }));
  const cambiarModo = (m) => { setModo(m); setErrores({}); setErrorGeneral(''); };

  const enviar = async (ev) => {
    ev.preventDefault();
    const e = validar(modo, form);
    setErrores(e);
    setErrorGeneral('');
    if (Object.keys(e).length) return;
    setEnviando(true);
    try {
      if (modo === 'login') await iniciarSesion(form.email.trim(), form.password);
      else await registrar(form.nombre.trim(), form.email.trim(), form.password);
      navegar(state?.desde || '/', { replace: true });
    } catch (err) {
      if (err.detalles?.length) setErrores(Object.fromEntries(err.detalles.map((d) => [d.campo, d.mensaje])));
      else setErrorGeneral(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="login-dividido">
      <div className="login-izq">
        <div className="login-form">
          <div className="pestanas" role="tablist">
            <button type="button" role="tab" aria-selected={modo === 'login'} className={modo === 'login' ? 'activa' : ''} onClick={() => cambiarModo('login')}>Entrar</button>
            <button type="button" role="tab" aria-selected={modo === 'registro'} className={modo === 'registro' ? 'activa' : ''} onClick={() => cambiarModo('registro')}>Registrarme</button>
          </div>

          <h1>{modo === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</h1>
          <p className="suave">
            {modo === 'login' ? 'Entra para reportar alertas y ver su estado.' : 'Regístrate para reportar alertas en tu municipio.'}
          </p>

          {errorGeneral && <div className="aviso error" role="alert">{errorGeneral}</div>}

          <form onSubmit={enviar} noValidate>
            {modo === 'registro' && (
              <label className="campo">Nombre
                <span className="entrada">
                  <span className="entrada-icono"><Icono nombre="perfil" /></span>
                  <input value={form.nombre} onChange={cambiar('nombre')} autoComplete="name" aria-invalid={Boolean(errores.nombre)} />
                </span>
                {errores.nombre && <div className="error-campo">{errores.nombre}</div>}
              </label>
            )}
            <label className="campo">Correo electrónico
              <span className="entrada">
                <span className="entrada-icono"><Icono nombre="correo" /></span>
                <input type="email" value={form.email} onChange={cambiar('email')} autoComplete="email" aria-invalid={Boolean(errores.email)} />
              </span>
              {errores.email && <div className="error-campo">{errores.email}</div>}
            </label>
            <label className="campo">Contraseña
              <span className="entrada con-ojo">
                <span className="entrada-icono"><Icono nombre="candado" /></span>
                <input type={verPassword ? 'text' : 'password'} value={form.password} onChange={cambiar('password')}
                  autoComplete={modo === 'login' ? 'current-password' : 'new-password'} aria-invalid={Boolean(errores.password)} />
                <button type="button" className="entrada-ojo" onClick={() => setVerPassword((v) => !v)}
                  aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={verPassword}>
                  <Icono nombre={verPassword ? 'ojo-cerrado' : 'ojo'} />
                </button>
              </span>
              {errores.password && <div className="error-campo">{errores.password}</div>}
            </label>
            <button className="btn primario bloque" disabled={enviando}>
              {enviando ? 'Enviando…' : modo === 'login' ? 'Entrar' : 'Crear cuenta'}
            </button>
          </form>
        </div>
      </div>

      <PanelCartografico />
    </section>
  );
}
