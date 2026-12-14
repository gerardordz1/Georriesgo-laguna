import { useCallback } from 'react';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { api } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import Cargando from './Cargando.jsx';
import ErrorApi from './ErrorApi.jsx';
import { etiquetaDia } from '../utils/fechas.js';

const max = (arr) => (arr.length ? Math.max(...arr) : null);
const min = (arr) => (arr.length ? Math.min(...arr) : null);
const nums = (serie, campo) => serie.map((d) => d[campo]).filter((v) => typeof v === 'number');

function Dato({ titulo, valor }) {
  return <div className="dato-resumen"><div className="suave">{titulo}</div><strong>{valor}</strong></div>;
}

export default function HistorialClima({ municipio, desde, hasta }) {
  const { data, error, cargando, recargar } = useApi(useCallback(() => api.historial({ municipio, desde, hasta }), [municipio, desde, hasta]));
  if (cargando) return <Cargando filas={3} />;
  if (error) return <ErrorApi error={error} onReintentar={recargar} />;

  const serie = data.data;
  if (serie.length === 0) return <div className="tarjeta estado">No hay datos de clima para {municipio} en este periodo.</div>;

  const lluviaTotal = nums(serie, 'lluviaMm').reduce((a, b) => a + b, 0);
  const diasConLluvia = nums(serie, 'lluviaMm').filter((v) => v >= 1).length;
  const hayViento = nums(serie, 'rachaMaxKmh').length > 0;
  const hayAire = nums(serie, 'usAqiMax').length > 0;
  const puntos = serie.length <= 62;
  const fmt = (v) => (v == null ? '—' : `${v}`);

  return (
    <div>
      <div className="grid cuatro" style={{ marginBottom: '1rem' }}>
        <Dato titulo="Temperatura máxima" valor={`${fmt(max(nums(serie, 'tmax')))} °C`} />
        <Dato titulo="Temperatura mínima" valor={`${fmt(min(nums(serie, 'tmin')))} °C`} />
        <Dato titulo="Lluvia acumulada" valor={`${Math.round(lluviaTotal * 10) / 10} mm`} />
        <Dato titulo="Días con lluvia (≥ 1 mm)" valor={diasConLluvia} />
      </div>

      <div className="tarjeta">
        <h2>Temperatura diaria (°C)</h2>
        <div className="grafica">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={serie} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="fecha" tickFormatter={etiquetaDia} minTickGap={32} fontSize={12} />
              <YAxis fontSize={12} unit="°" />
              <Tooltip labelFormatter={etiquetaDia} formatter={(v) => [`${v} °C`]} />
              <Legend />
              <Line type="monotone" dataKey="tmax" name="Máxima" stroke="#ea580c" dot={puntos} strokeWidth={2} connectNulls />
              <Line type="monotone" dataKey="tmin" name="Mínima" stroke="#1677ff" dot={puntos} strokeWidth={2} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="tarjeta">
        <h2>Lluvia diaria (mm)</h2>
        <div className="grafica">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={serie} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="fecha" tickFormatter={etiquetaDia} minTickGap={32} fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip labelFormatter={etiquetaDia} formatter={(v) => [`${v} mm`]} />
              <Bar dataKey="lluviaMm" name="Lluvia" fill="#1677ff" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {(hayViento || hayAire) && (
        <div className="tarjeta">
          <h2>Viento y calidad del aire</h2>
          <p className="suave" style={{ fontSize: '0.85rem' }}>Solo hay datos en los días registrados por el monitoreo en tiempo real; el histórico ERA5 no los incluye. La calidad del aire tiene resolución de ~45 km.</p>
          <div className="grafica">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={serie} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="fecha" tickFormatter={etiquetaDia} minTickGap={32} fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip labelFormatter={etiquetaDia} />
                <Legend />
                {hayViento && <Line type="monotone" dataKey="rachaMaxKmh" name="Racha máx. (km/h)" stroke="#7c3aed" dot={puntos} connectNulls />}
                {hayAire && <Line type="monotone" dataKey="usAqiMax" name="US AQI máx." stroke="#16a34a" dot={puntos} connectNulls />}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
      <p className="suave" style={{ fontSize: '0.8rem' }}>Fuente: Open-Meteo.com (reanálisis ERA5 del ECMWF/Copernicus para el histórico). Los días recientes pueden venir de lecturas horarias y ser parciales.</p>
    </div>
  );
}
