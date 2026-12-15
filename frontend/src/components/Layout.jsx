import { useState } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Atribucion from './Atribucion.jsx';

export default function Layout() {
  const { usuario, esAdmin } = useAuth();
  const { pathname } = useLocation();
  const [abierto, setAbierto] = useState(false);

  // El mapa en vivo es la vista principal: "/" y "/mapa" muestran el mismo visor
  const enlaces = [
    { a: '/', texto: 'Mapa', fin: true, tambien: '/mapa' },
    { a: '/alertas/nueva', texto: 'Reportar' }
  ];
  if (usuario) enlaces.push({ a: '/mis-alertas', texto: 'Mis alertas' });
  if (esAdmin) enlaces.push({ a: '/admin/moderacion', texto: 'Moderación' });
  enlaces.push({ a: '/acerca', texto: 'Acerca de' });
  enlaces.push(usuario ? { a: '/perfil', texto: 'Perfil' } : { a: '/login', texto: 'Iniciar sesión' });

  const claseNav = (e) => ({ isActive }) => (isActive || (e.tambien && pathname === e.tambien) ? 'activo' : undefined);
  // Pantallas a sangre completa: mapa, acceso (50/50) y reporte a página completa
  const completa = pathname === '/' || pathname === '/mapa' || pathname === '/login'
    || pathname === '/alertas/nueva' || /^\/alertas\/[^/]+\/editar$/.test(pathname);

  return (
    <div className="app">
      <header className="cabecera">
        <Link to="/" className="marca" onClick={() => setAbierto(false)}><img src="/favicon.svg" alt="" /><span>Georriesgo Laguna</span></Link>
        <button type="button" className="boton-menu" aria-expanded={abierto} aria-controls="nav-principal" onClick={() => setAbierto((v) => !v)}>
          {abierto ? 'Cerrar' : 'Menú'}
        </button>
        <nav id="nav-principal" className={`nav-principal${abierto ? ' abierto' : ''}`} aria-label="Principal">
          {enlaces.map((e) => (
            <NavLink key={e.a} to={e.a} end={e.fin} className={claseNav(e)} onClick={() => setAbierto(false)}>{e.texto}</NavLink>
          ))}
        </nav>
      </header>

      <main className={`contenido${completa ? ' completo' : ''}`}>
        <Outlet />
      </main>

      {!completa && <Atribucion />}
    </div>
  );
}
