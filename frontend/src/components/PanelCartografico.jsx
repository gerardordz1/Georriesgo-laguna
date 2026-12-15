import { useMemo } from 'react';
import municipiosGeo from '../data/municipios.js';

// Panel cartográfico del acceso: límites municipales reales (data/geo/municipios.geojson) sobre una retícula de coordenadas,
// con curvas de nivel y ríos esquemáticos. Es una ilustración institucional, no una fuente de datos.

const LON_MIN = -104.75, LON_MAX = -101.75, LAT_MIN = 24.0, LAT_MAX = 26.95;
const W = 600, H = 650;
const px = (lon) => ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * W;
const py = (lat) => ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * H;
const f1 = (n) => n.toFixed(1);

const MONITOREADOS = ['Torreón', 'Gómez Palacio', 'Lerdo', 'Matamoros'];

function rutaGeometria(geom) {
  const polis = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  let d = '';
  for (const poli of polis) {
    for (const anillo of poli) {
      let ult = null;
      let seg = '';
      anillo.forEach(([lon, lat], i) => {
        const x = px(lon), y = py(lat);
        // Simplificación visual: se omiten vértices a menos de ~1 px del anterior
        if (ult && Math.hypot(x - ult[0], y - ult[1]) < 1 && i < anillo.length - 1) return;
        seg += `${seg ? 'L' : 'M'}${f1(x)} ${f1(y)}`;
        ult = [x, y];
      });
      d += `${seg}Z`;
    }
  }
  return d;
}

// Curvas de nivel esquemáticas: anillos concéntricos deformados de forma determinista
function curvas(cx, cy, paso, anillos, fase) {
  const res = [];
  for (let k = 1; k <= anillos; k++) {
    const r = paso * k;
    let d = '';
    for (let i = 0; i <= 96; i++) {
      const t = (i / 96) * Math.PI * 2;
      const rr = r * (1 + 0.16 * Math.sin(2 * t + fase) + 0.09 * Math.sin(3 * t + 2 * fase) + 0.05 * Math.sin(5 * t - fase));
      d += `${i ? 'L' : 'M'}${f1(cx + rr * Math.cos(t))} ${f1(cy + rr * Math.sin(t) * 0.85)}`;
    }
    res.push({ d: `${d}Z`, mayor: k % 4 === 0 });
  }
  return res;
}

// Spline Catmull-Rom → curvas Bézier
function suave(pts) {
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d;
}
const ll = (lat, lon) => [px(lon), py(lat)];

const NAZAS = [ll(25.62, -104.75), ll(25.57, -104.35), ll(25.5, -104.0), ll(25.53, -103.72), ll(25.55, -103.52), ll(25.58, -103.45), ll(25.7, -103.38), ll(25.8, -103.25), ll(25.86, -103.05)];
const AGUANAVAL = [ll(24.0, -103.8), ll(24.45, -103.78), ll(24.9, -103.6), ll(25.25, -103.45), ll(25.5, -103.42)];

const CIUDADES = [
  { n: 'Torreón', lat: 25.5428, lon: -103.4068, dx: 2, dy: 20, a: 'middle' },
  { n: 'Gómez Palacio', lat: 25.5611, lon: -103.4986, dx: -9, dy: -7, a: 'end' },
  { n: 'Lerdo', lat: 25.5394, lon: -103.525, dx: -9, dy: 13, a: 'end' },
  { n: 'Matamoros', lat: 25.53, lon: -103.23, dx: 9, dy: 4, a: 'start' }
];

export default function PanelCartografico() {
  const municipios = useMemo(
    () => municipiosGeo.features.map((f) => ({ nombre: f.properties.nombre, d: rutaGeometria(f.geometry) })),
    []
  );
  const nivel = useMemo(
    () => [...curvas(150, 150, 16, 9, 0.4), ...curvas(480, 190, 15, 7, 1.7), ...curvas(330, 520, 17, 8, 2.9), ...curvas(80, 470, 13, 5, 4.1)],
    []
  );

  const lats = [24.0, 24.5, 25.0, 25.5, 26.0, 26.5];
  const lons = [-104.5, -104.0, -103.5, -103.0, -102.5, -102.0];

  return (
    <div className="cart-panel">
      <div className="cart-mapa">
      <svg className="cart-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        {/* Curvas de nivel */}
        <g fill="none" stroke="#2D6A58">
          {nivel.map((c, i) => <path key={i} d={c.d} strokeWidth={c.mayor ? 1 : 0.6} opacity={c.mayor ? 0.55 : 0.32} />)}
        </g>

        {/* Retícula de coordenadas */}
        <g stroke="#23584E" strokeWidth="0.6">
          {lats.map((v) => <line key={v} x1="0" x2={W} y1={py(v)} y2={py(v)} />)}
          {lons.map((v) => <line key={v} y1="0" y2={H} x1={px(v)} x2={px(v)} />)}
        </g>

        {/* Límites municipales (INEGI) */}
        <g strokeLinejoin="round">
          {municipios.map((m) => (
            <path key={m.nombre} d={m.d} fill={MONITOREADOS.includes(m.nombre) ? '#1E5647' : '#194A3E'} stroke="#4FA58D" strokeWidth="0.9" fillRule="evenodd" />
          ))}
        </g>

        <g fill="#9CC7B5" fontSize="9">
          {lats.map((v) => <text key={v} x={px(-104.55)} y={py(v) - 3}>{v.toFixed(1)}°N</text>)}
          {lons.map((v) => <text key={v} x={px(v) + 3} y={py(24.5) + 11}>{Math.abs(v).toFixed(1)}°O</text>)}
        </g>

        {/* Hidrografía esquemática */}
        <g fill="none" stroke="#7FB5C9" strokeWidth="1.6" strokeLinecap="butt">
          <path className="cart-rio" d={suave(NAZAS)} />
          <path className="cart-rio" d={suave(AGUANAVAL)} />
        </g>
        <g fontSize="9" fill="#A9CFDD" fontStyle="italic">
          <text x={px(-104.45)} y={py(25.6) - 8}>Río Nazas</text>
          <text x={px(-103.72)} y={py(24.55)}>Río Aguanaval</text>
        </g>

        <text x={px(-102.5)} y={py(24.8)} textAnchor="middle" fill="#3F8F78" fontSize="15" fontWeight="800" letterSpacing="6" style={{ fontFamily: 'var(--f-titulo)' }}>COMARCA LAGUNERA</text>

        {/* Ciudades con monitoreo automático */}
        {CIUDADES.map((c) => (
          <g key={c.n}>
            <rect x={px(c.lon) - 3.5} y={py(c.lat) - 3.5} width="7" height="7" fill="#E6EFEA" stroke="#133C33" strokeWidth="1.5" />
            <text className="cart-ciudad" x={px(c.lon) + c.dx} y={py(c.lat) + c.dy} textAnchor={c.a} fill="#E6EFEA" fontSize="11">{c.n}</text>
          </g>
        ))}

        {/* Norte y escala (20 km ≈ 0.2° de longitud a esta latitud) */}
        <g stroke="#B7CFC5" strokeWidth="1.2" fill="none">
          <path d="M540 150V108M540 108l-5 9M540 108l5 9" />
          <path d={`M440 572h${f1(0.2 * (W / (LON_MAX - LON_MIN)))}M440 567v10M${f1(440 + 0.2 * (W / (LON_MAX - LON_MIN)))} 567v10`} />
        </g>
        <text x="540" y="100" textAnchor="middle" fill="#B7CFC5" fontSize="11" fontWeight="700">N</text>
        <text x="440" y="590" fill="#B7CFC5" fontSize="9">20 km</text>
      </svg>
      </div>

      <div className="cart-info">
        <div className="sup">Sistema de monitoreo ambiental</div>
        <h2>Georriesgo Laguna</h2>
        <p>Alertas de clima y desastres naturales de la Comarca Lagunera, en Coahuila y Durango. Combina lecturas meteorológicas automáticas con reportes ciudadanos moderados.</p>
        <div className="cart-cifras">
          <div><b>11</b><span>municipios cubiertos</span></div>
          <div><b>4</b><span>con monitoreo automático</span></div>
          <div><b>30 min</b><span>entre lecturas</span></div>
        </div>
        <small>Datos: Open-Meteo y CAMS · Límites: INEGI · Hidrografía y relieve esquemáticos.</small>
      </div>
    </div>
  );
}
