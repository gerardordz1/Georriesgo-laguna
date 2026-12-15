// Colores de estados y severidades para los elementos que Leaflet dibuja con opciones JS (marcadores, radios, contornos).
// Son los mismos tonos de los puntos de los badges definidos en index.css.

export const SEV = {
  baja: { fondo: '#16A34A', borde: '#15803D' },
  media: { fondo: '#EAB308', borde: '#CA8A04' },
  alta: { fondo: '#EA580C', borde: '#C2410C' },
  critica: { fondo: '#DC2626', borde: '#B91C1C' }
};

export const COLOR_SEV = Object.fromEntries(Object.entries(SEV).map(([k, v]) => [k, v.fondo]));
export const BORDE_SEV = Object.fromEntries(Object.entries(SEV).map(([k, v]) => [k, v.borde]));

// Verdes de estructura usados en capas de Leaflet (límites municipales) y marcador de "mi ubicación"
export const VERDE = { 700: '#296B59', 800: '#1E5647', 900: '#133C33', linea: '#6B7B73' };
export const AZUL_UBICACION = '#0284C7';
