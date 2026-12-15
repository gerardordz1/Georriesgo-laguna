import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Circle, CircleMarker, GeoJSON, MapContainer, Popup, AttributionControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import CapaBase, { BarraMapa, CoordenadasMapa, LeyendaMapa, MenuCapas, PuenteMapa } from '../components/CapaBase.jsx';
import { CENTRO_INICIAL } from '../utils/mapa.js';
import TarjetaAlerta from '../components/TarjetaAlerta.jsx';
import HistorialClima from '../components/HistorialClima.jsx';
import ErrorApi from '../components/ErrorApi.jsx';
import { ChipSeveridad } from '../components/Chips.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import municipiosGeo from '../data/municipios.js';
import { RADIO_SEVERIDAD, SEVERIDADES, TIPOS, etiquetaTipo, haceCuanto } from '../utils/etiquetas.js';
import { AZUL_UBICACION, BORDE_SEV, COLOR_SEV, VERDE } from '../theme/colores.js';

const sinAcentos = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Agrupación de los tipos de alerta en el acordeón de capas (solo visual)
const GRUPOS = [
  { id: 'clima', titulo: 'Clima y Atmósfera', tipos: ['tormenta_electrica', 'granizo', 'tolvanera', 'calor_extremo', 'ola_de_calor', 'frio_extremo', 'helada', 'nieve', 'sequia', 'lluvia_intensa', 'viento_fuerte', 'calidad_aire'] },
  { id: 'hidro', titulo: 'Sismos / Hidrología', tipos: ['sismo', 'inundacion', 'agua'] },
  { id: 'otros', titulo: 'Incendios y Otros', tipos: ['incendio', 'otro'] }
];
const grupoDe = (t) => GRUPOS.find((g) => g.tipos.includes(t))?.id ?? 'otros';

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
  const mapaRef = useRef(null);
  const [filtros, setFiltros] = useState({ municipio: '', tipo: '', severidad: '', estatus: 'activa' });
  const [busqueda, setBusqueda] = useState('');
  const [panelFiltros, setPanelFiltros] = useState(false);
  const [panelCapas, setPanelCapas] = useState(false);
  const [lista, setLista] = useState(false);
  const [clima, setClima] = useState(false);
  const [municipioClima, setMunicipioClima] = useState('Torreón');
  // Radio aproximado de afectación: apagado por defecto para mantener el mapa limpio
  const [capas, setCapas] = useState({ limites: true, halos: false, automatica: true, manual: true });
  const [tiposOcultos, setTiposOcultos] = useState([]);
  const [punto, setPunto] = useState(null);
  const [avisoUbic, setAvisoUbic] = useState('');

  const catalogos = useApi(useCallback(() => api.catalogos(), []));
  const alertas = useApi(useCallback(() => api.alertas({ ...filtros, limit: 200 }), [filtros]));

  const municipios = useMemo(() => Object.values(catalogos.data?.data.municipios ?? {}).flat(), [catalogos.data]);
  const monitoreados = catalogos.data?.data.monitoreados ?? [];
  const sugerencias = busqueda.trim().length < 1 ? [] : municipios.filter((m) => sinAcentos(m).includes(sinAcentos(busqueda.trim())));
  const items = alertas.data?.data ?? [];
  // Lo que se dibuja y se lista: alertas recibidas menos las capas apagadas
  const visibles = items.filter((a) => !tiposOcultos.includes(a.tipo) && (a.origen === 'automatica' ? capas.automatica : capas.manual));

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

  const reportar = () => navegar(usuario ? '/alertas/nueva' : '/login', { state: { desde: '/alertas/nueva' } });

  // Los menús desplegables (Capas / Filtros) se excluyen entre sí; Lista y Clima comparten el panel lateral
  const verCapas = () => { setPanelCapas((v) => !v); setPanelFiltros(false); };
  const verFiltros = () => { setPanelFiltros((v) => !v); setPanelCapas(false); };
  const verLista = () => { setLista((v) => !v); setClima(false); };
  const verClima = () => { setClima((v) => !v); setLista(false); };
  const cerrarPanel = () => { setLista(false); setClima(false); };

  const alternarCapa = (k) => setCapas((c) => ({ ...c, [k]: !c[k] }));
  const alternarTipo = (t) => setTiposOcultos((o) => (o.includes(t) ? o.filter((x) => x !== t) : [...o, t]));

  const conteoTipos = {};
  for (const a of items) conteoTipos[a.tipo] = (conteoTipos[a.tipo] ?? 0) + 1;
  const secciones = [
    {
      id: 'monitoreo',
      titulo: 'Monitoreo y capas',
      opciones: [
        { id: 'limites', etiqueta: 'Límites municipales', marcado: capas.limites, onCambio: () => alternarCapa('limites') },
        { id: 'halos', etiqueta: 'Radio aproximado de afectación', marcado: capas.halos, onCambio: () => alternarCapa('halos') },
        { id: 'automatica', etiqueta: 'Alertas automáticas', cantidad: items.filter((a) => a.origen === 'automatica').length, marcado: capas.automatica, onCambio: () => alternarCapa('automatica') },
        { id: 'manual', etiqueta: 'Reportes manuales', cantidad: items.filter((a) => a.origen !== 'automatica').length, marcado: capas.manual, onCambio: () => alternarCapa('manual') }
      ]
    },
    ...GRUPOS.map((g) => ({
      id: g.id,
      titulo: g.titulo,
      opciones: Object.entries(conteoTipos)
        .filter(([t]) => grupoDe(t) === g.id)
        .sort((a, b) => b[1] - a[1])
        .map(([t, n]) => ({ id: t, etiqueta: etiquetaTipo(t), cantidad: n, marcado: !tiposOcultos.includes(t), onCambio: () => alternarTipo(t) }))
    }))
  ];

  const estiloMunicipio = (f) => (f.properties.nombre === filtros.municipio
    ? { color: VERDE[800], weight: 3, fillColor: VERDE[800], fillOpacity: 0.12 }
    : { color: VERDE.linea, weight: 1, dashArray: '4 4', fill: false });

  const panelAbierto = lista || clima;

  return (
    <div className={`mapa-wrap${panelAbierto ? ' con-panel' : ''}`}>
      <MapContainer center={CENTRO_INICIAL} zoom={9} className="mapa" attributionControl={false} zoomControl={false}>
        <CapaBase />
        <AttributionControl position="bottomright" prefix="Límites: INEGI · Clima y aire: Open-Meteo.com y CAMS · Leaflet" />
        <PuenteMapa mapaRef={mapaRef} />
        {capas.limites && <GeoJSON key={filtros.municipio} data={municipiosGeo} style={estiloMunicipio} interactive={false} />}
        <Vista municipio={filtros.municipio} punto={punto} />

        {visibles.map((a) => {
          // GeoJSON es [lng, lat]; Leaflet usa [lat, lng]
          const [lng, lat] = a.ubicacion.coordinates;
          const color = COLOR_SEV[a.severidad];
          return (
            <span key={a._id}>
              {capas.halos && <Circle center={[lat, lng]} radius={RADIO_SEVERIDAD[a.severidad]} pathOptions={{ color, weight: 1, dashArray: '4 4', fillColor: color, fillOpacity: 0.05 }} interactive={false} />}
              <CircleMarker center={[lat, lng]} radius={8} pathOptions={{ color: '#FFFFFF', weight: 2, fillColor: color, fillOpacity: 1 }}>
                <Popup>
                  <div className="popup-alerta">
                    <strong>{a.titulo}</strong>
                    <div>{a.municipio}, {a.estado} · {haceCuanto(a.fechaInicio)}</div>
                    <div className="fila-chips">
                      <ChipSeveridad valor={a.severidad} />
                      <span className={`chip ${a.estatus === 'activa' ? 'activa' : 'resuelta'}`}>{a.estatus === 'activa' ? 'Activa' : 'Resuelta'}</span>
                    </div>
                    <Link to={`/alertas/${a._id}`}>Ver detalle</Link>
                  </div>
                </Popup>
              </CircleMarker>
            </span>
          );
        })}
        {punto && <CircleMarker center={punto} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: AZUL_UBICACION, fillOpacity: 1 }}><Popup>Tu ubicación</Popup></CircleMarker>}

        <CoordenadasMapa />
      </MapContainer>

      <div className="hud">
        <BarraMapa
          mapaRef={mapaRef}
          capasAbiertas={panelCapas}
          filtrosAbiertos={panelFiltros}
          hayFiltros={Boolean(hayFiltros)}
          listaAbierta={lista}
          climaAbierto={clima}
          onCapas={verCapas}
          onFiltros={verFiltros}
          onLista={verLista}
          onClima={verClima}
          onUbicacion={miUbicacion}
          onReportar={reportar}
        >
          {esAdmin && <Link className="bm-btn" to="/admin/moderacion">Revisar alertas</Link>}
        </BarraMapa>

        {panelCapas && <MenuCapas secciones={secciones} />}

        {panelFiltros && (
          <div className="menu-flot">
            <label className="campo">Buscar municipio
              <input type="search" placeholder="Escribe un municipio…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </label>
            {sugerencias.length > 0 && (
              <ul className="sugerencias">
                {sugerencias.map((m) => <li key={m}><button type="button" onClick={() => elegirMunicipio(m)}>{m}</button></li>)}
              </ul>
            )}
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
            <button type="button" className="btn bloque" onClick={() => setFiltros({ municipio: '', tipo: '', severidad: '', estatus: 'activa' })}>Limpiar filtros</button>
          </div>
        )}
      </div>

      <LeyendaMapa />

      {alertas.cargando && <div className="mapa-estado">Cargando alertas…</div>}
      {alertas.error && <div className="mapa-estado error"><ErrorApi error={alertas.error} onReintentar={alertas.recargar} /></div>}
      {!alertas.cargando && !alertas.error && visibles.length === 0 && <div className="mapa-estado">No hay alertas con estos filtros.</div>}
      {avisoUbic && <div className="mapa-estado error" onClick={() => setAvisoUbic('')}>{avisoUbic}</div>}

      {panelAbierto && (
        <aside className="mapa-lateral" aria-label={clima ? 'Clima' : 'Lista de alertas'}>
          <div className="lateral-cab">
            <h2>{clima ? 'Clima actual' : `Alertas (${visibles.length})`}</h2>
            <button type="button" className="btn compacto" onClick={cerrarPanel}>Cerrar</button>
          </div>
          <div className="lateral-cuerpo">
            {clima
              ? <HistorialClima municipio={municipioClima} municipios={monitoreados.length ? monitoreados : [municipioClima]} onMunicipio={setMunicipioClima} />
              : (
                <div className="panel-lista">
                  {visibles.map((a) => <TarjetaAlerta key={a._id} alerta={a} />)}
                  {visibles.length === 0 && <div className="estado">Sin alertas.</div>}
                </div>
              )}
          </div>
        </aside>
      )}
    </div>
  );
}
