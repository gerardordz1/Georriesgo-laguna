import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import Cargando from '../components/Cargando.jsx';
import ErrorApi from '../components/ErrorApi.jsx';
import TarjetaAlerta from '../components/TarjetaAlerta.jsx';

const FILTROS = [['', 'Todas'], ['pendiente', 'Pendientes'], ['aprobada', 'Validadas'], ['rechazada', 'Rechazadas']];

export default function MisAlertas() {
  const [filtro, setFiltro] = useState('');
  const { data, error, cargando, recargar } = useApi(useCallback(() => api.misAlertas({ aprobacion: filtro, limit: 100 }), [filtro]));
  const items = data?.data ?? [];

  return (
    <section>
      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <h1>Mis alertas</h1>
        <Link className="btn primario" to="/alertas/nueva">Nuevo reporte</Link>
      </div>
      <p className="suave">Revisa el estado de tus reportes: pendientes de moderación, aprobados o rechazados con su motivo.</p>

      <div className="panel-lista">
        <div className="tabs" role="tablist" aria-label="Filtrar por estado">
          {FILTROS.map(([k, v]) => (
            <button key={k} role="tab" aria-selected={filtro === k} className={filtro === k ? 'activo' : ''} onClick={() => setFiltro(k)}>{v}</button>
          ))}
        </div>
        {cargando && <Cargando />}
        {error && <ErrorApi error={error} onReintentar={recargar} />}
        {data && (items.length === 0
          ? (
            <div className="estado">
              <p>{filtro ? 'No tienes alertas con este estado.' : 'Aún no has reportado ninguna alerta.'}</p>
              <Link className="btn primario" to="/alertas/nueva">Crear mi primer reporte</Link>
            </div>
          )
          : items.map((a) => <TarjetaAlerta key={a._id} alerta={a} mostrarAprobacion />))}
      </div>
      {data && items.length > 0 && <p className="suave" style={{ fontSize: '0.85rem' }}>{data.total} alerta{data.total === 1 ? '' : 's'}</p>}
    </section>
  );
}
