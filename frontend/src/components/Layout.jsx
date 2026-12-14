import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Atribucion from './Atribucion.jsx';
import Icono from './Icono.jsx';

export default function Layout() {
  const { usuario, esAdmin } = useAuth();
  const { pathname } = useLocation();

  const enlaces = [
    { a: '/', texto: 'Inicio', icono: 'inicio', fin: true },
    { a: '/mapa', texto: 'Mapa', icono: 'mapa' },
    { a: '/historial', texto: 'Historial', icono: 'historial' }
  ];
  if (usuario) enlaces.push({ a: '/mis-alertas', texto: 'Mis alertas', icono: 'alertas' });
  if (esAdmin) enlaces.push({ a: '/admin/moderacion', texto: 'Moderación', icono: 'moderacion' });
  enlaces.push(usuario
    ? { a: '/perfil', texto: 'Perfil', icono: 'perfil' }
    : { a: '/login', texto: 'Iniciar sesión', icono: 'login' });

  const claseNav = ({ isActive }) => (isActive ? 'activo' : undefined);
  const mapaCompleto = pathname === '/mapa';

  return (
    <div className="app">
      <header className="cabecera">
        <Link to="/" className="marca"><img src="/favicon.svg" alt="" />Georriesgo Laguna</Link>
        <nav className="nav-superior" aria-label="Principal">
          {enlaces.map((e) => <NavLink key={e.a} to={e.a} end={e.fin} className={claseNav}>{e.texto}</NavLink>)}
          <NavLink to="/acerca" className={claseNav}>Acerca de</NavLink>
        </nav>
      </header>

      <main className={`contenido${mapaCompleto ? ' completo' : ''}`}>
        <Outlet />
      </main>

      {!mapaCompleto && <Atribucion />}

      <nav className="nav-inferior" aria-label="Principal móvil">
        {enlaces.map((e) => (
          <NavLink key={e.a} to={e.a} end={e.fin} className={claseNav}>
            <Icono nombre={e.icono} />
            <span>{e.texto}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
