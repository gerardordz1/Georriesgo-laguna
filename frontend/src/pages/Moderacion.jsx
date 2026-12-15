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
  const [pestana, setPestana] = useState('');

  const items = useMemo(() => data?.data ?? [], [data]);
  const porTipo = useMemo(() => {
    const c = {};
    for (const a of items) c[a.tipo] = (c[a.tipo] ?? 0) + 1;
    return c;
  }, [items]);

  const visibles = items.filter((a) => {
    if (tipo && a.tipo !== tipo) return false;
    // Pestañas: solo existen pendientes; "En revisión" es la alerta que se está moderando ahora
    if (pestana === 'revision' && a._id !== abierta) return false;
    if (pestana === 'pendiente' && a._id === abierta) return false;
    const q = sinAcentos(busqueda.trim());
    return !q || sinAcentos(`${a.titulo} ${a.municipio} ${a.colonia} ${etiquetaTipo(a.tipo)}`).includes(q);
  });

  return (
    <section>
      <h1>Moderación</h1>
      <p className="suave">Lista de alertas pendientes · {data ? `${data.total} reporte${data.total === 1 ? '' : 's'}` : '…'}</p>

      <div className="panel-lista">
        <div className="tabs" role="tablist" aria-label="Estado de revisión">
          {[['', `Todas (${items.length})`], ['pendiente', 'Pendientes'], ['revision', 'En revisión']].map(([k, v]) => (
            <button key={k} role="tab" aria-selected={pestana === k} className={pestana === k ? 'activo' : ''} onClick={() => setPestana(k)}>{v}</button>
          ))}
        </div>
        <div className="lista-herramientas">
          <input className="buscar" type="search" placeholder="Buscar por municipio, zona o tipo…" value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar pendientes" />
          <select className="buscar" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Filtrar por tipo">
            <option value="">Todos los tipos</option>
            {Object.entries(porTipo).map(([t, n]) => <option key={t} value={t}>{etiquetaTipo(t)} ({n})</option>)}
          </select>
        </div>

        {cargando && <Cargando />}
        {error && <ErrorApi error={error} onReintentar={recargar} />}
        {data && (visibles.length === 0
          ? <div className="estado">{items.length === 0 ? 'No hay alertas pendientes de revisión.' : 'Ninguna alerta coincide con los filtros.'}</div>
          : visibles.map((a) => (
            <article key={a._id} className="fila-mod">
              <div className="cabecera-fila">
                <div className="cuerpo">
                  {a.fotos?.[0] && <img className="mod-foto" src={urlFoto(a.fotos[0])} alt="Evidencia" loading="lazy" />}
                  <div style={{ minWidth: 0 }}>
                    <Link to={`/alertas/${a._id}`}><strong>{a.titulo}</strong></Link>
                    <div className="suave" style={{ fontSize: '0.85rem' }}>
                      {[a.colonia, a.municipio, a.estado].filter(Boolean).join(', ')} · {etiquetaTipo(a.tipo)} · {haceCuanto(a.createdAt)}
                    </div>
                    <div className="suave" style={{ fontSize: '0.82rem' }}>Reportó: {a.creadaPor?.nombre ?? 'Usuario eliminado'}</div>
                  </div>
                </div>
                <div className="fila" style={{ flex: 'none', gap: 8 }}>
                  <ChipSeveridad valor={a.severidad} />
                  {abierta === a._id
                    ? <span className="chip revision">En revisión</span>
                    : <span className="chip pendiente">Pendiente</span>}
                  <button className="btn compacto" onClick={() => setAbierta(abierta === a._id ? null : a._id)}>{abierta === a._id ? 'Ocultar' : 'Moderar'}</button>
                </div>
              </div>
              {abierta === a._id && (
                <div className="detalle">
                  {a.descripcion && <p>{a.descripcion}</p>}
                  <AccionesModeracion alerta={a} onHecho={() => { setAbierta(null); recargar(); }} />
                </div>
              )}
            </article>
          )))}
      </div>
    </section>
  );
}
