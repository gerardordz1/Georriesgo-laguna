import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Perfil() {
  const { usuario, esAdmin, cerrarSesion } = useAuth();
  const navegar = useNavigate();

  const salir = () => {
    cerrarSesion();
    navegar('/', { replace: true });
  };

  return (
    <section>
      <h1>Perfil</h1>
      <div className="tarjeta">
        <h2>{usuario.nombre}</h2>
        <p className="suave">{usuario.email}</p>
        <span className={`chip ${esAdmin ? 'admin' : ''}`}>{esAdmin ? 'Administrador' : 'Usuario'}</span>
      </div>
      <div className="grid dos">
        <Link className="btn primario" to="/alertas/nueva">Crear alerta</Link>
        <Link className="btn" to="/mis-alertas">Mis alertas</Link>
        {esAdmin && <Link className="btn" to="/admin/moderacion">Moderación</Link>}
      </div>
      <p />
      <button className="btn peligro bloque" onClick={salir}>Cerrar sesión</button>
    </section>
  );
}
