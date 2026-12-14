import { SEQUIA } from '../config/umbrales.js';

const LEYENDA = 'Generada automáticamente con datos de Open-Meteo (pronóstico reciente contra promedio histórico ERA5).';
const MS_DIA = 86400000;
const num = (v) => typeof v === 'number' && Number.isFinite(v);

export const aFecha = (ms) => new Date(ms).toISOString().slice(0, 10);
const aMs = (fecha) => Date.parse(`${fecha}T00:00:00Z`);

// Ventana de `dias` días que termina en `fin` (YYYY-MM-DD, inclusive)
export function ventana(fin, dias = SEQUIA.ventanaDias) {
    const ms = aMs(fin);
    return { desde: aFecha(ms - (dias - 1) * MS_DIA), hasta: fin };
}

// Promedio de lluvia de la misma ventana calendario en años anteriores. docs: [{ fecha, lluviaMm }].
// Solo cuentan los años con la ventana completa (todos los días con dato).
export function promedioHistorico(docs, fin, dias = SEQUIA.ventanaDias) {
    const lluvia = new Map(docs.filter((d) => num(d.lluviaMm)).map((d) => [d.fecha, d.lluviaMm]));
    const anioFin = Number(fin.slice(0, 4));
    const mesDia = fin.slice(5);
    const primerAnio = Math.min(anioFin, ...[...lluvia.keys()].map((k) => Number(k.slice(0, 4))));
    let suma = 0;
    let anios = 0;
    for (let y = anioFin - 1; y >= primerAnio; y--) {
        const finY = aFecha(Date.UTC(y, Number(mesDia.slice(0, 2)) - 1, Number(mesDia.slice(3))));
        let total = 0;
        let completos = 0;
        for (let ms = aMs(ventana(finY, dias).desde); ms <= aMs(finY); ms += MS_DIA) {
            const v = lluvia.get(aFecha(ms));
            if (v === undefined) break;
            total += v;
            completos++;
        }
        if (completos === dias) {
            suma += total;
            anios++;
        }
    }
    return { promedioMm: anios ? suma / anios : null, anios };
}

// Función pura. evaluable=false si falta dato o histórico (nunca dispara ni resuelve alertas)
export function evaluarSequia({ lluviaMm, promedioMm, anios } = {}) {
    if (!num(lluviaMm) || !num(promedioMm) || promedioMm <= 0 || !Number.isInteger(anios) || anios < SEQUIA.minAnios) {
        return { evaluable: false, razon: null, condicion: null };
    }
    const razon = lluviaMm / promedioMm;
    let severidad = null;
    for (const [umbral, s] of SEQUIA.razones) if (razon <= umbral) severidad = s;
    const r = Math.round(razon * 100) / 100;
    const valores = { lluviaMm: Math.round(lluviaMm * 10) / 10, promedioMm: Math.round(promedioMm * 10) / 10, razon: r, anios, ventanaDias: SEQUIA.ventanaDias };
    const condicion = severidad && {
        claveRegla: 'sequia', tipo: 'sequia', severidad, titulo: 'Sequía',
        descripcion: `Lluvia de ${valores.lluviaMm} mm en ${SEQUIA.ventanaDias} días, ${Math.round(razon * 100)}% del promedio histórico (${valores.promedioMm} mm, ${anios} años). ${LEYENDA}`,
        valores
    };
    return { evaluable: true, razon, condicion };
}
