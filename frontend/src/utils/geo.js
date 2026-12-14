// Punto en polígono sin dependencias. Mismo algoritmo (ray casting con huecos) que backend/src/utils/geo.js.
// GeoJSON usa [lng, lat]; Leaflet usa [lat, lng]: estas funciones reciben lat y lng por separado y con nombre.

function dentroDeAnillo(lng, lat, anillo) {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i];
    const [xj, yj] = anillo[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

// geometry: Polygon o MultiPolygon
function dentroDeGeometria(lng, lat, geometry) {
  const poligonos = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return poligonos.some(([exterior, ...huecos]) =>
    dentroDeAnillo(lng, lat, exterior) && !huecos.some((h) => dentroDeAnillo(lng, lat, h)));
}

// Devuelve { nombre, estado, cvegeo } del municipio que contiene el punto, o null si cae fuera de todos
export function municipioEnPunto(geojson, lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const f = geojson.features.find((x) => dentroDeGeometria(lng, lat, x.geometry));
  return f ? { ...f.properties } : null;
}

export function puntoEnMunicipio(geojson, nombre, lat, lng) {
  const f = geojson.features.find((x) => x.properties.nombre === nombre);
  return f ? dentroDeGeometria(lng, lat, f.geometry) : null;
}
