import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import Cargando from '../components/Cargando.jsx';
import ErrorApi from '../components/ErrorApi.jsx';
import TarjetaAlerta from '../components/TarjetaAlerta.jsx';
import TarjetaClimaActual from '../components/TarjetaClimaActual.jsx';
import { ORDEN_SEVERIDAD, SEVERIDADES, etiquetaTipo } from '../utils/etiquetas.js';

export default function Inicio() {
  const { usuario } = useAuth();
  const clima = useApi(useCallback(() => api.climaActual(), []));
  const resumen = useApi(useCallback(() => api.resumen(), []));
  const recientes = useApi(useCallback(() => api.alertas({ estatus: 'activa', limit: 5 }), []));

  const r = resumen.data?.data;

  return (
    <div>
      <section className="cab-pagina">
        <h1>Resumen</h1>
        <p>Clima actual, alertas activas y últimos reportes de la Comarca Lagunera (Coahuila y Durango).</p>
        <div className="fila">
          <Link className="btn primario" to="/mapa">Ver mapa de alertas</Link>
          <Link className="btn" to={usuario ? '/alertas/nueva' : '/login'}>{usuario ? 'Reportar una alerta' : 'Iniciar sesión para reportar'}</Link>
        </div>
      </section>

      <h2 className="seccion-titulo">Clima actual</h2>
      {clima.cargando && <Cargando filas={2} />}
      {clima.error && <ErrorApi error={clima.error} onReintentar={clima.recargar} />}
      {clima.data && (clima.data.data.length === 0
        ? <div className="tarjeta estado">Aún no hay lecturas de clima. El servidor las actualiza cada 30 minutos.</div>
        : <div className="grid cuatro">{clima.data.data.map((l) => <TarjetaClimaActual key={l.municipio} l={l} />)}</div>)}

      <h2 className="seccion-titulo">Alertas activas</h2>
      {resumen.cargando && <Cargando filas={1} />}
      {resumen.error && <ErrorApi error={resumen.error} onReintentar={resumen.recargar} />}
      {r && (
        <div className="tarjeta">
          <div className="fila" style={{ justifyContent: 'space-between' }}>
            <div><span className="total">{r.total}</span> <span className="suave">alerta{r.total === 1 ? '' : 's'} activa{r.total === 1 ? '' : 's'}</span></div>
            <Link to="/mapa">Ver en el mapa</Link>
          </div>
          {r.total === 0
            ? <p className="suave">No hay alertas activas en este momento.</p>
            : (
              <>
                <div className="fila" style={{ margin: '0.75rem 0' }}>
                  {ORDEN_SEVERIDAD.filter((s) => r.porSeveridad[s]).map((s) => (
                    <span key={s} className={`chip ${s}`}>{SEVERIDADES[s]}: {r.porSeveridad[s]}</span>
                  ))}
                </div>
                <div className="fila">
                  {Object.entries(r.porTipo).sort((a, b) => b[1] - a[1]).map(([t, n]) => (
                    <span key={t} className="chip">{etiquetaTipo(t)}: {n}</span>
                  ))}
                </div>
              </>
            )}
        </div>
      )}

      <h2 className="seccion-titulo">Últimas alertas</h2>
      {recientes.cargando && <Cargando />}
      {recientes.error && <ErrorApi error={recientes.error} onReintentar={recientes.recargar} />}
      {recientes.data && (recientes.data.data.length === 0
        ? <div className="tarjeta estado">Sin alertas activas.</div>
        : <div className="panel-lista">{recientes.data.data.map((a) => <TarjetaAlerta key={a._id} alerta={a} />)}</div>)}

      <p className="suave" style={{ fontSize: '0.8rem', marginTop: '1rem' }}>
        {clima.data?.atribucion} El granizo es una estimación, no hay datos de rayos, la calidad del aire tiene resolución de ~45 km y las alertas simuladas se marcan como tales.
      </p>
    </div>
  );
}
