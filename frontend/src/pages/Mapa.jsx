import { useCallback, useEffect, useMemo, useState } from 'react';
import { Circle, CircleMarker, GeoJSON, MapContainer, Popup, AttributionControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import CapaBase from '../components/CapaBase.jsx';
import { CENTRO_INICIAL } from '../utils/mapa.js';
import TarjetaAlerta from '../components/TarjetaAlerta.jsx';
import ErrorApi from '../components/ErrorApi.jsx';
import { ChipSeveridad } from '../components/Chips.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import municipiosGeo from '../data/municipios.js';
import { COLOR_SEVERIDAD, RADIO_SEVERIDAD, SEVERIDADES, TIPOS, etiquetaTipo, haceCuanto } from '../utils/etiquetas.js';

const sinAcentos = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Mueve la vista cuando cambia el municipio filtrado o se pide "mi ubicación"
function Vista({ municipio, punto }) {
  const mapa = useMap();
  useEffect(() => {
    if (!municipio) return;
    const f = municipiosGeo.features.find((x) => x.properties.nombre === municipio);
    if (f) mapa.fitBounds(L.geoJSON(f).getBounds(), { padding: [20, 20] });
  }, [municipio, mapa]);
  useEffect(() => {
    if (punto) mapa.setView(punto, 14);
  }, [punto, mapa]);
  return null;
}

export default function Mapa() {
  const navegar = useNavigate();
  const { usuario, esAdmin } = useAuth();
  const [filtros, setFiltros] = useState({ municipio: '', tipo: '', severidad: '', estatus: 'activa' });
  const [busqueda, setBusqueda] = useState('');
  const [panelFiltros, setPanelFiltros] = useState(false);
  const [lista, setLista] = useState(false);
  const [fab, setFab] = useState(false);
  const [punto, setPunto] = useState(null);
  const [avisoUbic, setAvisoUbic] = useState('');

  const catalogos = useApi(useCallback(() => api.catalogos(), []));
  const alertas = useApi(useCallback(() => api.alertas({ ...filtros, limit: 200 }), [filtros]));

  const municipios = useMemo(() => Object.values(catalogos.data?.data.municipios ?? {}).flat(), [catalogos.data]);
  const sugerencias = busqueda.trim().length < 1 ? [] : municipios.filter((m) => sinAcentos(m).includes(sinAcentos(busqueda.trim())));
  const items = alertas.data?.data ?? [];

  const poner = (campo) => (ev) => setFiltros((f) => ({ ...f, [campo]: ev.target.value }));
  const elegirMunicipio = (m) => { setFiltros((f) => ({ ...f, municipio: m })); setBusqueda(''); };
  const hayFiltros = filtros.municipio || filtros.tipo || filtros.severidad || filtros.estatus !== 'activa';

  const miUbicacion = () => {
    setAvisoUbic('');
    if (!navigator.geolocation) return setAvisoUbic('Tu navegador no permite geolocalización.');
    navigator.geolocation.getCurrentPosition(
      (p) => setPunto([p.coords.latitude, p.coords.longitude]),
      () => setAvisoUbic('No se pudo obtener tu ubicación. Requiere HTTPS (o localhost) y tu permiso.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const estiloMunicipio = (f) => (f.properties.nombre === filtros.municipio
    ? { color: '#1677ff', weight: 3, fillColor: '#1677ff', fillOpacity: 0.1 }
    : { color: '#8a94a6', weight: 1, dashArray: '4 4', fill: false });

  return (
    <div className="mapa-wrap">
      <MapContainer center={CENTRO_INICIAL} zoom={9} className="mapa" attributionControl={false} zoomControl={false}>
        <CapaBase />
        <AttributionControl position="bottomright" prefix="Límites: INEGI · Clima y aire: Open-Meteo.com y CAMS · Leaflet" />
        <GeoJSON key={filtros.municipio} data={municipiosGeo} style={estiloMunicipio} interactive={false} />
        <Vista municipio={filtros.municipio} punto={punto} />

        {items.map((a) => {
          // GeoJSON es [lng, lat]; Leaflet usa [lat, lng]
          const [lng, lat] = a.ubicacion.coordinates;
          const color = COLOR_SEVERIDAD[a.severidad];
          return (
            <span key={a._id}>
              <Circle center={[lat, lng]} radius={RADIO_SEVERIDAD[a.severidad]} pathOptions={{ color, weight: 1, fillColor: color, fillOpacity: 0.18 }} interactive={false} />
              <CircleMarker center={[lat, lng]} radius={9} pathOptions={{ color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }}>
                <Popup>
                  <strong>{a.titulo}</strong><br />
                  {a.municipio}, {a.estado} · {haceCuanto(a.fechaInicio)}<br />
                  <ChipSeveridad valor={a.severidad} /> <span className="chip">{etiquetaTipo(a.tipo)}</span><br />
                  <Link to={`/alertas/${a._id}`}>Ver detalle</Link>
                </Popup>
              </CircleMarker>
            </span>
          );
        })}
        {punto && <CircleMarker center={punto} radius={8} pathOptions={{ color: '#fff', weight: 2, fillColor: '#1677ff', fillOpacity: 1 }}><Popup>Tu ubicación</Popup></CircleMarker>}
      </MapContainer>

      <div className="mapa-buscador">
        <div className="buscador">
          <input type="search" placeholder="Buscar municipio…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar municipio" />
          <button className={`btn-icono${hayFiltros ? ' activo' : ''}`} onClick={() => setPanelFiltros((v) => !v)} aria-label="Filtros" aria-expanded={panelFiltros}>⚙</button>
        </div>
        {sugerencias.length > 0 && (
          <ul className="sugerencias">
            {sugerencias.map((m) => <li key={m}><button onClick={() => elegirMunicipio(m)}>{m}</button></li>)}
          </ul>
        )}
        {filtros.municipio && (
          <div className="fila" style={{ marginTop: '0.5rem' }}>
            <button className="chip" onClick={() => elegirMunicipio('')}>{filtros.municipio} ✕</button>
          </div>
        )}
        {panelFiltros && (
          <div className="panel-filtros">
            <label className="campo">Municipio
              <select value={filtros.municipio} onChange={poner('municipio')}>
                <option value="">Todos</option>
                {municipios.map((m) => <option key={m}>{m}</option>)}
              </select>
            </label>
            <label className="campo">Tipo
              <select value={filtros.tipo} onChange={poner('tipo')}>
                <option value="">Todos</option>
                {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="campo">Severidad
              <select value={filtros.severidad} onChange={poner('severidad')}>
                <option value="">Todas</option>
                {Object.entries(SEVERIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="campo">Estatus
              <select value={filtros.estatus} onChange={poner('estatus')}>
                <option value="activa">Activas</option>
                <option value="resuelta">Resueltas</option>
                <option value="">Todas</option>
              </select>
            </label>
            <button className="btn bloque" onClick={() => setFiltros({ municipio: '', tipo: '', severidad: '', estatus: 'activa' })}>Limpiar filtros</button>
          </div>
        )}
      </div>

      {alertas.cargando && <div className="mapa-estado">Cargando alertas…</div>}
      {alertas.error && <div className="mapa-estado error"><ErrorApi error={alertas.error} onReintentar={alertas.recargar} /></div>}
      {!alertas.cargando && !alertas.error && items.length === 0 && <div className="mapa-estado">No hay alertas con estos filtros.</div>}
      {avisoUbic && <div className="mapa-estado error" onClick={() => setAvisoUbic('')}>{avisoUbic}</div>}

      <div className="mapa-acciones">
        {fab && (
          <>
            <button className="pastilla" onClick={() => { setLista(true); setFab(false); }}>Todas las alertas ({items.length})</button>
            {esAdmin && <Link className="pastilla" to="/admin/moderacion">Revisar alertas</Link>}
            <button className="pastilla" onClick={() => navegar(usuario ? '/alertas/nueva' : '/login', { state: { desde: '/alertas/nueva' } })}>+ Agregar reporte</button>
          </>
        )}
        <button className="fab" onClick={() => setFab((v) => !v)} aria-label="Acciones" aria-expanded={fab}>{fab ? '✕' : '+'}</button>
        <button className="btn-icono grande" onClick={miUbicacion} aria-label="Usar mi ubicación">◎</button>
      </div>

      {lista && (
        <aside className="mapa-lista" aria-label="Lista de alertas">
          <div className="fila" style={{ justifyContent: 'space-between', marginBottom: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>Alertas ({items.length})</h2>
            <button className="btn" onClick={() => setLista(false)}>Cerrar</button>
          </div>
          <div className="grid">
            {items.map((a) => <TarjetaAlerta key={a._id} alerta={a} />)}
            {items.length === 0 && <div className="estado">Sin alertas.</div>}
          </div>
        </aside>
      )}
    </div>
  );
}
