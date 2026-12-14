import { readFileSync } from 'node:fs';

const RADIO_TIERRA_KM = 6371;
const rad = (g) => (g * Math.PI) / 180;

export function haversineKm(lat1, lng1, lat2, lng2) {
    const dLat = rad(lat2 - lat1);
    const dLng = rad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * RADIO_TIERRA_KM * Math.asin(Math.sqrt(a));
}

// Límites municipales (INEGI 2025). Fuente única compartida con el frontend: data/geo/municipios.geojson
const RUTA_MUNICIPIOS = new URL('../../../data/geo/municipios.geojson', import.meta.url);
const poligonosPorMunicipio = new Map(
    JSON.parse(readFileSync(RUTA_MUNICIPIOS, 'utf8')).features.map((f) => [f.properties.nombre, f.geometry.coordinates])
);

// Ray casting sobre un anillo [[lng, lat], ...]
function dentroDeAnillo(lng, lat, anillo) {
    let dentro = false;
    for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
        const [xi, yi] = anillo[i];
        const [xj, yj] = anillo[j];
        if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
    }
    return dentro;
}

// null si el municipio no tiene polígono cargado
export function puntoEnMunicipio(municipio, lng, lat) {
    const poligonos = poligonosPorMunicipio.get(municipio);
    if (!poligonos) return null;
    return poligonos.some(([exterior, ...huecos]) =>
        dentroDeAnillo(lng, lat, exterior) && !huecos.some((h) => dentroDeAnillo(lng, lat, h)));
}
