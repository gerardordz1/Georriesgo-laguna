import { useCallback } from 'react';
import { api } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import Cargando from './Cargando.jsx';
import ErrorApi from './ErrorApi.jsx';
import TarjetaClimaActual from './TarjetaClimaActual.jsx';

// Bloque de clima plano del visor. Muestra la lectura actual (GET /clima/actual) del municipio elegido;
// municipios y onMunicipio dibujan la navegación por municipio dentro del mismo bloque.
export default function HistorialClima({ municipio, municipios = [], onMunicipio }) {
  const { data, error, cargando, recargar } = useApi(useCallback(() => api.climaActual(), []));

  const nav = onMunicipio && municipios.length > 0 && (
    <div className="clima-muni" role="group" aria-label="Municipio monitoreado">
      {municipios.map((m) => (
        <button key={m} type="button" aria-pressed={m === municipio} onClick={() => onMunicipio(m)}>{m}</button>
      ))}
    </div>
  );

  if (cargando) return <div className="clima-plano"><div className="clima-top">{nav}</div><Cargando filas={2} /></div>;
  if (error) return <div><ErrorApi error={error} onReintentar={recargar} /></div>;

  const lectura = data.data.find((l) => l.municipio === municipio);
  if (!lectura) {
    return (
      <div className="clima-plano">
        <div className="clima-top">{nav}</div>
        <div className="estado">Aún no hay lectura de clima para {municipio}. El servidor las actualiza cada 30 minutos.</div>
      </div>
    );
  }
  return (
    <>
      <TarjetaClimaActual l={lectura}>{nav}</TarjetaClimaActual>
      <p className="suave" style={{ fontSize: '0.75rem', padding: '8px 16px' }}>{data.atribucion}</p>
    </>
  );
}
