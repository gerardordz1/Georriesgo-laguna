import { useState } from 'react';
import { TileLayer } from 'react-leaflet';
import { ATRIBUCION_STADIA } from '../utils/mapa.js';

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
