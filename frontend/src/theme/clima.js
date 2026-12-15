// Deriva la condición meteorológica a partir de los datos reales que ya entrega la API (solo presentación).

export const ETIQUETA_CONDICION = {
  despejado: 'Cielo despejado',
  parcial: 'Poco nublado',
  nublado: 'Cielo nublado',
  lluvia: 'Lluvia',
  tormenta: 'Tormenta',
  viento: 'Viento fuerte',
  nieve: 'Nieve'
};

// Lectura actual (GET /clima/actual): usa el código WMO y, si falta, las magnitudes medidas
export function condicionActual(l) {
  const c = l.codigoClima;
  if (c >= 95) return 'tormenta';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86 || l.nieveCm > 0) return 'nieve';
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || l.lluviaMm >= 0.1) return 'lluvia';
  if (l.rachasKmh >= 50 || l.polvo >= 50) return 'viento';
  if (c === 2) return 'parcial';
  if (c === 3 || c === 45 || c === 48) return 'nublado';
  return 'despejado';
}

// Resumen diario (GET /clima/historial): no trae código WMO, así que solo se distingue lo que los datos permiten
export function condicionDia(d) {
  if (d.lluviaMm >= 1) return 'lluvia';
  if (d.rachaMaxKmh >= 50) return 'viento';
  if (d.lluviaMm > 0) return 'nublado';
  return 'despejado';
}

export function textoDia(d) {
  if (d.lluviaMm >= 1) return `Lluvia ${d.lluviaMm} mm`;
  if (d.rachaMaxKmh >= 50) return `Rachas ${Math.round(d.rachaMaxKmh)} km/h`;
  if (d.lluviaMm > 0) return 'Lluvia mínima';
  return 'Sin lluvia';
}
