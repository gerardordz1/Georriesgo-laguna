// Genera data/geo/municipios.geojson con los 11 municipios del catálogo del backend.
// Uso: node data/geo/generar-municipios.mjs <AGEM_05.geojson> <AGEM_10.geojson>
// Fuente de los archivos de entrada: https://github.com/MacWilliXD/INEGI-geojson (carpeta geojson_descargas, INEGI 2025)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Clave INEGI (cvegeo) -> nombre exacto del catálogo del backend (backend/src/config/catalogos.js)
const CLAVES = {
    '05035': { nombre: 'Torreón', estado: 'Coahuila' },
    '05017': { nombre: 'Matamoros', estado: 'Coahuila' },
    '05033': { nombre: 'San Pedro de las Colonias', estado: 'Coahuila' },
    '05009': { nombre: 'Francisco I. Madero', estado: 'Coahuila' },
    '05036': { nombre: 'Viesca', estado: 'Coahuila' },
    '10007': { nombre: 'Gómez Palacio', estado: 'Durango' },
    '10012': { nombre: 'Lerdo', estado: 'Durango' },
    '10013': { nombre: 'Mapimí', estado: 'Durango' },
    '10036': { nombre: 'Tlahualilo', estado: 'Durango' },
    '10004': { nombre: 'Cuencamé', estado: 'Durango' },
    '10030': { nombre: 'San Pedro del Gallo', estado: 'Durango' }
};

const DECIMALES = 4; // ~11 m, suficiente para detectar municipio con un clic
const redondear = (n) => Number(n.toFixed(DECIMALES));

// Redondea y elimina vértices consecutivos repetidos; descarta anillos degenerados
function limpiarAnillo(anillo) {
    const salida = [];
    for (const [x, y] of anillo) {
        const p = [redondear(x), redondear(y)];
        const u = salida[salida.length - 1];
        if (!u || u[0] !== p[0] || u[1] !== p[1]) salida.push(p);
    }
    return salida.length >= 4 ? salida : null;
}

function limpiarGeometria(geom) {
    const poligonos = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    const limpios = poligonos
        .map((poli) => poli.map(limpiarAnillo))
        .filter((poli) => poli[0])
        .map((poli) => poli.filter(Boolean));
    return { type: 'MultiPolygon', coordinates: limpios };
}

const entradas = process.argv.slice(2);
if (entradas.length === 0) {
    console.error('Uso: node data/geo/generar-municipios.mjs <AGEM_05.geojson> <AGEM_10.geojson>');
    process.exit(1);
}

const encontrados = new Map();
for (const archivo of entradas) {
    const fc = JSON.parse(readFileSync(archivo, 'utf8'));
    for (const f of fc.features) {
        const info = CLAVES[f.properties.cvegeo];
        if (!info) continue;
        encontrados.set(f.properties.cvegeo, {
            type: 'Feature',
            properties: { nombre: info.nombre, estado: info.estado, cvegeo: f.properties.cvegeo },
            geometry: limpiarGeometria(f.geometry)
        });
    }
}

const faltan = Object.keys(CLAVES).filter((c) => !encontrados.has(c));
if (faltan.length) {
    console.error(`Faltan municipios en los archivos de entrada: ${faltan.join(', ')}`);
    process.exit(1);
}

const salida = fileURLToPath(new URL('./municipios.geojson', import.meta.url));
const fc = { type: 'FeatureCollection', features: Object.keys(CLAVES).map((c) => encontrados.get(c)) };
writeFileSync(salida, JSON.stringify(fc));
console.log(`OK ${fc.features.length} municipios -> ${salida}`);
