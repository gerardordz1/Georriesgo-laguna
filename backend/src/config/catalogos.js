export const TIPOS = [
    'tormenta_electrica', 'granizo', 'tolvanera', 'calor_extremo', 'ola_de_calor',
    'frio_extremo', 'helada', 'nieve', 'sequia', 'inundacion', 'lluvia_intensa',
    'viento_fuerte', 'incendio', 'calidad_aire', 'agua', 'sismo', 'otro'
];

export const SEVERIDADES = ['baja', 'media', 'alta', 'critica'];
export const ESTATUS = ['activa', 'resuelta'];
export const ORIGENES = ['automatica', 'usuario', 'admin'];
export const APROBACIONES = ['pendiente', 'aprobada', 'rechazada'];
export const ROLES = ['usuario', 'admin'];

export const MUNICIPIOS_POR_ESTADO = {
    Coahuila: ['Torreón', 'Matamoros', 'San Pedro de las Colonias', 'Francisco I. Madero', 'Viesca'],
    Durango: ['Gómez Palacio', 'Lerdo', 'Mapimí', 'Tlahualilo', 'Cuencamé', 'San Pedro del Gallo']
};

export const ESTADOS = Object.keys(MUNICIPIOS_POR_ESTADO);
export const MUNICIPIOS = Object.values(MUNICIPIOS_POR_ESTADO).flat();

// Cubre la extensión total de los 11 municipios (data/geo/municipios.geojson)
export const BBOX = { latMin: 24.0, latMax: 26.9, lngMin: -104.7, lngMax: -101.8 };

export function estadoDeMunicipio(m) {
    return ESTADOS.find((e) => MUNICIPIOS_POR_ESTADO[e].includes(m)) || null;
}

export function dentroDeBBox(lng, lat) {
    return Number.isFinite(lng) && Number.isFinite(lat) &&
        lat >= BBOX.latMin && lat <= BBOX.latMax &&
        lng >= BBOX.lngMin && lng <= BBOX.lngMax;
}

// Centros aproximados de cada municipio (para centrar el mapa) y radio de referencia; la validación del punto usa los polígonos de data/geo
export const CENTROS_MUNICIPIOS = {
    'Torreón': { lat: 25.5428, lng: -103.4068, radioKm: 30 },
    'Gómez Palacio': { lat: 25.5611, lng: -103.4986, radioKm: 30 },
    'Lerdo': { lat: 25.5394, lng: -103.5250, radioKm: 30 },
    'Matamoros': { lat: 25.5300, lng: -103.2300, radioKm: 30 },
    'San Pedro de las Colonias': { lat: 25.7600, lng: -102.9800, radioKm: 60 },
    'Francisco I. Madero': { lat: 25.7700, lng: -103.2700, radioKm: 60 },
    'Viesca': { lat: 25.3400, lng: -102.8000, radioKm: 60 },
    'Mapimí': { lat: 25.8300, lng: -103.8500, radioKm: 60 },
    'Tlahualilo': { lat: 26.1100, lng: -103.4400, radioKm: 60 },
    'Cuencamé': { lat: 24.8700, lng: -103.7000, radioKm: 60 },
    'San Pedro del Gallo': { lat: 25.5600, lng: -104.2900, radioKm: 60 }
};

// Municipios con monitoreo automático de clima
export const MUNICIPIOS_MONITOREADOS = ['Torreón', 'Gómez Palacio', 'Lerdo', 'Matamoros'];
