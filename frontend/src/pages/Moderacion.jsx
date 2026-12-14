import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, urlFoto } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import Cargando from '../components/Cargando.jsx';
import ErrorApi from '../components/ErrorApi.jsx';
import AccionesModeracion from '../components/AccionesModeracion.jsx';
import { ChipSeveridad } from '../components/Chips.jsx';
import { etiquetaTipo, haceCuanto } from '../utils/etiquetas.js';

const sinAcentos = (s) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Moderacion() {
  const { data, error, cargando, recargar } = useApi(useCallback(() => api.pendientes({ limit: 100 }), []));
  const [busqueda, setBusqueda] = useState('');
  const [tipo, setTipo] = useState('');
  const [abierta, setAbierta] = useState(null);

  const items = useMemo(() => data?.data ?? [], [data]);
  const porTipo = useMemo(() => {
    const c = {};
    for (const a of items) c[a.tipo] = (c[a.tipo] ?? 0) + 1;
    return c;
  }, [items]);

  const visibles = items.filter((a) => {
    if (tipo && a.tipo !== tipo) return false;
    const q = sinAcentos(busqueda.trim());
    return !q || sinAcentos(`${a.titulo} ${a.municipio} ${a.colonia} ${etiquetaTipo(a.tipo)}`).includes(q);
  });

  return (
    <section>
      <h1>Moderación</h1>
      <p className="suave">Lista de alertas pendientes · {data ? `${data.total} reporte${data.total === 1 ? '' : 's'}` : '…'}</p>

      <input className="buscar" type="search" placeholder="Buscar por municipio, zona o tipo…" value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar pendientes" />

      <div className="fila" style={{ margin: '0.75rem 0' }} role="group" aria-label="Filtrar por tipo">
        <button className={`chip-filtro${tipo === '' ? ' activo' : ''}`} onClick={() => setTipo('')}>Todos ({items.length})</button>
        {Object.entries(porTipo).map(([t, n]) => (
          <button key={t} className={`chip-filtro${tipo === t ? ' activo' : ''}`} onClick={() => setTipo(t)}>{etiquetaTipo(t)} ({n})</button>
        ))}
      </div>

      {cargando && <Cargando />}
      {error && <ErrorApi error={error} onReintentar={recargar} />}
      {data && (visibles.length === 0
        ? <div className="tarjeta estado">{items.length === 0 ? '🎉 No hay alertas pendientes de revisión.' : 'Ninguna alerta coincide con la búsqueda.'}</div>
        : (
          <div className="grid">
            {visibles.map((a) => (
              <article key={a._id} className="tarjeta" style={{ marginBottom: 0 }}>
                <div className="mod-fila">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Link to={`/alertas/${a._id}`}><strong>{a.titulo}</strong></Link>
                    <div className="suave">{[a.colonia, a.municipio, a.estado].filter(Boolean).join(', ')}</div>
                    <div className="fila" style={{ margin: '0.4rem 0' }}>
                      <ChipSeveridad valor={a.severidad} />
                      <span className="chip">{etiquetaTipo(a.tipo)}</span>
                      <span className="suave">{haceCuanto(a.createdAt)}</span>
                    </div>
                    <div className="suave" style={{ fontSize: '0.85rem' }}>Reportó: {a.creadaPor?.nombre ?? 'Usuario eliminado'}</div>
                  </div>
                  {a.fotos?.[0] && <img className="mod-foto" src={urlFoto(a.fotos[0])} alt="Evidencia" loading="lazy" />}
                </div>
                <div className="fila" style={{ justifyContent: 'space-between', marginTop: '0.5rem' }}>
                  <span className="chip pendiente">Pendiente de revisión</span>
                  <button className="btn" onClick={() => setAbierta(abierta === a._id ? null : a._id)}>{abierta === a._id ? 'Ocultar' : 'Moderar'}</button>
                </div>
                {abierta === a._id && (
                  <div style={{ marginTop: '0.75rem' }}>
                    {a.descripcion && <p>{a.descripcion}</p>}
                    <AccionesModeracion alerta={a} onHecho={() => { setAbierta(null); recargar(); }} />
                  </div>
                )}
              </article>
            ))}
          </div>
        ))}
    </section>
  );
}
