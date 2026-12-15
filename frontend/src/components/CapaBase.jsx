import { useEffect, useState } from 'react';
import { TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { ATRIBUCION_STADIA } from '../utils/mapa.js';
import { SEVERIDADES } from '../utils/etiquetas.js';
import { COLOR_SEV } from '../theme/colores.js';

const CLAVE = import.meta.env.VITE_STADIA_KEY;
const ERRORES_PARA_RESPALDO = 4;

// Teselas Stadia "Alidade Smooth". Sin clave se usa autenticación por dominio; si las teselas fallan
// repetidamente (dominio no autorizado, p. ej. localhost) se cambia a OpenStreetMap.
export default function CapaBase() {
  const [errores, setErrores] = useState(0);
  const respaldo = errores >= ERRORES_PARA_RESPALDO;

  if (respaldo) {
    return (
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
        maxZoom={19}
      />
    );
  }
  return (
    <TileLayer
      url={`https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png${CLAVE ? `?api_key=${CLAVE}` : ''}`}
      attribution={ATRIBUCION_STADIA}
      maxZoom={20}
      eventHandlers={{ tileerror: () => setErrores((n) => n + 1) }}
    />
  );
}

/* ------------------------------------------------------------------------------------------------
   Controles sencillos del visor. Solo presentación: las acciones llegan por props desde pages/Mapa.jsx.
   ------------------------------------------------------------------------------------------------ */

// Va DENTRO de <MapContainer>: entrega la instancia del mapa a un ref para que la barra (fuera del mapa) pueda hacer zoom
export function PuenteMapa({ mapaRef }) {
  const mapa = useMap();
  useEffect(() => {
    mapaRef.current = mapa;
    return () => { mapaRef.current = null; };
  }, [mapa, mapaRef]);
  return null;
}

// Barra de botones estándar: Zoom + / −, Capas, Filtros, Lista, Clima, Mi ubicación y "+ Reportar alerta"
export function BarraMapa({ mapaRef, capasAbiertas, filtrosAbiertos, hayFiltros, listaAbierta, climaAbierto, onCapas, onFiltros, onLista, onClima, onUbicacion, onReportar, children }) {
  return (
    <div className="barra-mapa" role="toolbar" aria-label="Controles del mapa">
      <div className="grupo-bm">
        <button type="button" className="bm-btn zoom" onClick={() => mapaRef.current?.zoomIn()} aria-label="Acercar">+</button>
        <button type="button" className="bm-btn zoom" onClick={() => mapaRef.current?.zoomOut()} aria-label="Alejar">−</button>
      </div>
      <button type="button" className="bm-btn" aria-pressed={capasAbiertas} onClick={onCapas}>Capas</button>
      <button type="button" className="bm-btn" aria-pressed={filtrosAbiertos || hayFiltros} onClick={onFiltros}>Filtros</button>
      <button type="button" className="bm-btn" aria-pressed={listaAbierta} onClick={onLista}>Lista</button>
      <button type="button" className="bm-btn" aria-pressed={climaAbierto} onClick={onClima}>Clima</button>
      <button type="button" className="bm-btn" onClick={onUbicacion}>Mi ubicación</button>
      {children}
      <button type="button" className="bm-btn primario" onClick={onReportar}>+ Reportar alerta</button>
    </div>
  );
}

// Menú desplegable simple de capas. secciones: [{ id, titulo, opciones: [{ id, etiqueta, cantidad, marcado, onCambio }] }]
export function MenuCapas({ secciones }) {
  return (
    <div className="menu-flot" role="group" aria-label="Capas del mapa">
      {secciones.map((s) => (
        <fieldset key={s.id}>
          <legend>{s.titulo}</legend>
          {s.opciones.length === 0
            ? <p className="menu-vacio">Sin alertas en esta capa.</p>
            : s.opciones.map((o) => (
              <label key={o.id} className="capa-op">
                <input type="checkbox" checked={o.marcado} onChange={o.onCambio} />
                <span>{o.etiqueta}</span>
                {o.cantidad != null && <span className="cant">{o.cantidad}</span>}
              </label>
            ))}
        </fieldset>
      ))}
    </div>
  );
}

const fmtHora = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

// Esquina inferior derecha: LAT / LON del cursor (o del centro) y marca de tiempo. Va DENTRO de <MapContainer>.
export function CoordenadasMapa() {
  const mapa = useMap();
  const [pos, setPos] = useState(() => mapa.getCenter());
  const [ahora, setAhora] = useState(() => new Date());

  useMapEvents({
    mousemove: (e) => setPos(e.latlng),
    moveend: () => setPos(mapa.getCenter())
  });
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="coords">
      <div><b>LAT</b> {pos.lat.toFixed(4)} &nbsp;<b>LON</b> {pos.lng.toFixed(4)}</div>
      <div><time dateTime={ahora.toISOString()}>{fmtHora.format(ahora).replace(/\./g, '')}</time></div>
    </div>
  );
}

// Esquina inferior izquierda: leyenda de severidad
export function LeyendaMapa() {
  const [abierta, setAbierta] = useState(false);
  return (
    <div className="leyenda">
      {abierta && (
        <div className="leyenda-cuerpo" id="leyenda-cuerpo">
          <ul>
            {Object.entries(SEVERIDADES).map(([k, v]) => <li key={k}><i style={{ '--c': COLOR_SEV[k] }} />{v}</li>)}
          </ul>
        </div>
      )}
      <button type="button" className="bm-btn" aria-expanded={abierta} aria-controls="leyenda-cuerpo" onClick={() => setAbierta((v) => !v)}>
        Leyenda {abierta ? '−' : '+'}
      </button>
    </div>
  );
}
