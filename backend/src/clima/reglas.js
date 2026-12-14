import { UMBRALES as U } from '../config/umbrales.js';

const LEYENDA = 'Generada automáticamente con datos de Open-Meteo.';
const num = (v) => typeof v === 'number' && Number.isFinite(v);

// Nivel más alto alcanzado. dir 1: valor >= umbral; dir -1: valor <= umbral
function nivel(valor, niveles, dir = 1) {
    if (!num(valor)) return null;
    let sev = null;
    for (const [umbral, s] of niveles) {
        if (dir === 1 ? valor >= umbral : valor <= umbral) sev = s;
    }
    return sev;
}

function regla(claveRegla, tipo, severidad, titulo, detalle, valores) {
    return { claveRegla, tipo, severidad, titulo, descripcion: `${detalle}. ${LEYENDA}`, valores };
}

// Ventanas de `dias` días consecutivos que incluyen hoy. Por contrato, diario = [-2, -1, hoy, +1, +2]
const INDICE_HOY = 2;
function ventanasHoy(diario, dias) {
    if (!Array.isArray(diario)) return [];
    const res = [];
    for (let ini = Math.max(0, INDICE_HOY - dias + 1); ini <= INDICE_HOY; ini++) {
        const v = diario.slice(ini, ini + dias);
        if (v.length === dias) res.push(v);
    }
    return res;
}

export function evaluarLectura({ lectura = {}, lluvia24hMm = null, diario = [] } = {}) {
    const l = lectura;
    const out = [];

    let s = nivel(l.temperatura, U.calorExtremo);
    if (s) out.push(regla('calor_extremo', 'calor_extremo', s, 'Calor extremo',
        `Temperatura de ${l.temperatura} °C`, { temperatura: l.temperatura }));

    const calor = ventanasHoy(diario, U.olaCalor.dias).find((v) => v.every((d) => num(d.tmax) && d.tmax >= U.olaCalor.minimo));
    if (calor) {
        const alta = calor.every((d) => d.tmax >= U.olaCalor.minimoAlta);
        out.push(regla('ola_de_calor', 'ola_de_calor', alta ? 'alta' : 'media', 'Ola de calor',
            `Máximas de ${calor.map((d) => d.tmax).join(', ')} °C en ${U.olaCalor.dias} días consecutivos`,
            { tmax: calor.map((d) => d.tmax) }));
    }

    s = nivel(l.sensacion, U.frioExtremo, -1);
    if (s) out.push(regla('frio_extremo', 'frio_extremo', s, 'Frío extremo',
        `Sensación térmica de ${l.sensacion} °C`, { sensacion: l.sensacion }));

    s = nivel(l.temperatura, U.helada, -1);
    if (s) out.push(regla('helada', 'helada', s, 'Helada',
        `Temperatura de ${l.temperatura} °C`, { temperatura: l.temperatura }));

    const frio = ventanasHoy(diario, U.olaFrio.dias).find((v) => v.every((d) => num(d.tmin) && d.tmin <= U.olaFrio.maximo));
    if (frio) {
        const alta = frio.every((d) => d.tmin <= U.olaFrio.maximoAlta);
        out.push(regla('ola_de_frio', 'frio_extremo', alta ? 'alta' : 'media', 'Ola de frío',
            `Mínimas de ${frio.map((d) => d.tmin).join(', ')} °C en ${U.olaFrio.dias} días consecutivos`,
            { tmin: frio.map((d) => d.tmin) }));
    }

    const polvoso = (num(l.pm10) && l.pm10 >= U.tolvanera.pm10Min) || (num(l.polvo) && l.polvo >= U.tolvanera.polvoMin);
    s = polvoso ? nivel(l.rachasKmh, U.tolvanera.rachas) : null;
    if (s) out.push(regla('tolvanera', 'tolvanera', s, 'Tolvanera',
        `Rachas de ${l.rachasKmh} km/h con partículas elevadas (PM10 ${l.pm10 ?? 'N/D'}, polvo ${l.polvo ?? 'N/D'} µg/m³)`,
        { rachasKmh: l.rachasKmh, pm10: l.pm10 ?? null, polvo: l.polvo ?? null }));

    s = nivel(l.rachasKmh, U.vientoFuerte);
    if (s) out.push(regla('viento_fuerte', 'viento_fuerte', s, 'Viento fuerte',
        `Rachas de ${l.rachasKmh} km/h`, { rachasKmh: l.rachasKmh }));

    s = num(l.codigoClima) ? U.tormentaElectrica[l.codigoClima] ?? null : null;
    if (s) out.push(regla('tormenta_electrica', 'tormenta_electrica', s, 'Tormenta eléctrica',
        `Código de clima ${l.codigoClima} (tormenta)`, { codigoClima: l.codigoClima }));

    if (num(l.codigoClima) && l.codigoClima >= U.granizo.codigoMin && l.codigoClima <= U.granizo.codigoMax) {
        s = nivel(l.cape, U.granizo.cape);
        if (s) out.push(regla('granizo', 'granizo', s, 'Riesgo de granizo (estimado)',
            `Tormenta con CAPE de ${l.cape} J/kg; es una estimación, no una detección`,
            { codigoClima: l.codigoClima, cape: l.cape }));
    }

    s = nivel(l.lluviaMm, U.lluviaIntensa);
    if (s) out.push(regla('lluvia_intensa', 'lluvia_intensa', s, 'Lluvia intensa',
        `Precipitación de ${l.lluviaMm} mm en la última hora`, { lluviaMm: l.lluviaMm }));

    s = nivel(lluvia24hMm, U.inundacion);
    if (s) out.push(regla('inundacion', 'inundacion', s, 'Riesgo de inundación',
        `Lluvia acumulada de ${lluvia24hMm} mm en 24 horas`, { lluvia24hMm }));

    s = num(l.nieveCm) && l.nieveCm > 0 ? (l.nieveCm >= U.nieve.alta ? 'alta' : 'media') : null;
    if (s) out.push(regla('nieve', 'nieve', s, 'Nevada',
        `Nieve de ${l.nieveCm} cm`, { nieveCm: l.nieveCm }));

    s = nivel(l.usAqi, U.calidadAire);
    if (s) out.push(regla('calidad_aire', 'calidad_aire', s, 'Mala calidad del aire',
        `Índice US AQI de ${l.usAqi}`, { usAqi: l.usAqi }));

    return out;
}
