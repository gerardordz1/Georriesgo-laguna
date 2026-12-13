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

export const BBOX = { latMin: 24.6, latMax: 26.4, lngMin: -104.5, lngMax: -102.5 };

export function estadoDeMunicipio(m) {
    return ESTADOS.find((e) => MUNICIPIOS_POR_ESTADO[e].includes(m)) || null;
}

export function dentroDeBBox(lng, lat) {
    return Number.isFinite(lng) && Number.isFinite(lat) &&
        lat >= BBOX.latMin && lat <= BBOX.latMax &&
        lng >= BBOX.lngMin && lng <= BBOX.lngMax;
}
