import Alerta from '../models/Alerta.js';
import Lectura from '../models/Lectura.js';
import { CENTROS_MUNICIPIOS, MUNICIPIOS_MONITOREADOS } from '../config/catalogos.js';
import HistoricoDiario from '../models/HistoricoDiario.js';
import { LIMPIAS_PARA_RESOLVER, SEQUIA } from '../config/umbrales.js';
import { obtenerHorario, obtenerAire, obtenerDiario, obtenerLluviaDiaria } from './openMeteo.js';
import { evaluarLectura } from './reglas.js';
import { evaluarSequia, promedioHistorico, ventana, aFecha } from './sequia.js';

const MS_HORA = 3600000;
const PREFIJO_SIMULACION = '[SIMULACIÓN] ';

const estado = {
    ultimaEjecucion: null,
    ok: null,
    error: null,
    lecturasGuardadas: 0,
    alertasCreadas: 0,
    alertasActualizadas: 0,
    alertasResueltas: 0
};
let corriendo = false;

export const obtenerEstado = () => ({ ...estado });

// Convierte la respuesta horaria de una coordenada en { [ms]: { campo: valor } }
function porHora(hourly, mapa) {
    const filas = {};
    (hourly?.time ?? []).forEach((t, i) => {
        const fila = {};
        for (const [origen, campo] of Object.entries(mapa)) {
            const v = hourly[origen]?.[i];
            if (v !== null && v !== undefined) fila[campo] = v;
        }
        filas[t * 1000] = fila;
    });
    return filas;
}

const MAPA_CLIMA = {
    temperature_2m: 'temperatura', apparent_temperature: 'sensacion', relative_humidity_2m: 'humedad',
    precipitation: 'lluviaMm', snowfall: 'nieveCm', weather_code: 'codigoClima', cape: 'cape',
    wind_gusts_10m: 'rachasKmh', visibility: 'visibilidadM'
};
const MAPA_AIRE = { pm10: 'pm10', pm2_5: 'pm25', dust: 'polvo', ozone: 'ozono', us_aqi: 'usAqi' };

function construirOperaciones(municipios, horario, aire) {
    const ops = [];
    municipios.forEach((municipio, i) => {
        const clima = porHora(horario[i]?.hourly, MAPA_CLIMA);
        const calidad = porHora(aire[i]?.hourly, MAPA_AIRE);
        const horas = new Set([...Object.keys(clima), ...Object.keys(calidad)]);
        for (const ms of horas) {
            const fecha = new Date(Number(ms));
            ops.push({
                updateOne: {
                    filter: { municipio, fecha },
                    update: { $set: { ...clima[ms], ...calidad[ms], fuente: 'open-meteo' } },
                    upsert: true
                }
            });
        }
    });
    return ops;
}

function diarioDe(respuesta) {
    const d = respuesta?.daily;
    return (d?.time ?? []).map((fecha, i) => ({
        fecha,
        tmax: d.temperature_2m_max?.[i] ?? null,
        tmin: d.temperature_2m_min?.[i] ?? null
    }));
}

// Crea, actualiza y (solo en ciclos reales) resuelve las alertas automáticas de un municipio
export async function sincronizarAlertas(municipio, condiciones, { simulada = false } = {}) {
    const res = { creadas: 0, actualizadas: 0, resueltas: 0 };
    const centro = CENTROS_MUNICIPIOS[municipio];
    const base = { origen: 'automatica', estatus: 'activa', municipio, simulada: simulada ? true : { $ne: true } };

    for (const c of condiciones) {
        const titulo = `${simulada ? PREFIJO_SIMULACION : ''}${c.titulo} en ${municipio}`;
        const datos = { titulo, descripcion: c.descripcion, severidad: c.severidad, valores: c.valores, limpiasConsecutivas: 0 };
        const actualizada = await Alerta.updateOne({ ...base, claveRegla: c.claveRegla }, { $set: datos });
        if (actualizada.matchedCount) {
            res.actualizadas++;
            continue;
        }
        try {
            await Alerta.create({
                ...datos,
                tipo: c.tipo,
                municipio,
                claveRegla: c.claveRegla,
                ubicacion: { type: 'Point', coordinates: [centro.lng, centro.lat] },
                origen: 'automatica',
                aprobacion: 'aprobada',
                estatus: 'activa',
                fuente: 'open-meteo',
                simulada
            });
            res.creadas++;
        } catch (err) {
            if (err.code !== 11000) throw err; // ya existe una activa con esa regla
        }
    }

    if (!simulada) {
        const vigentes = condiciones.map((c) => c.claveRegla);
        const sinCumplir = { ...base, claveRegla: { $nin: [...vigentes, 'sequia'] } };
        await Alerta.updateMany(sinCumplir, { $inc: { limpiasConsecutivas: 1 } });
        const r = await Alerta.updateMany(
            { ...sinCumplir, limpiasConsecutivas: { $gte: LIMPIAS_PARA_RESOLVER } },
            { $set: { estatus: 'resuelta', fechaFin: new Date() } }
        );
        res.resueltas = r.modifiedCount;
    }
    return res;
}

// Ejecuta una evaluación con valores inventados: no usa Open-Meteo ni escribe lecturas
async function simular(municipio, valores) {
    const condiciones = evaluarLectura({ lectura: valores, lluvia24hMm: valores.lluvia24hMm ?? null, diario: [] });
    const r = await sincronizarAlertas(municipio, condiciones, { simulada: true });
    return { ok: true, simulacion: true, municipio, condiciones: condiciones.length, alertasCreadas: r.creadas, alertasActualizadas: r.actualizadas, alertasResueltas: 0 };
}

export async function actualizarClima({ valoresSimulados, municipio } = {}) {
    if (valoresSimulados) return simular(municipio, valoresSimulados);
    if (corriendo) return { omitido: true, mensaje: 'Ya hay una actualización en curso' };
    corriendo = true;

    const resumen = { lecturasGuardadas: 0, alertasCreadas: 0, alertasActualizadas: 0, alertasResueltas: 0 };
    try {
        const municipios = MUNICIPIOS_MONITOREADOS;
        const [horario, aire, diario] = await Promise.all([
            obtenerHorario(municipios), obtenerAire(municipios), obtenerDiario(municipios)
        ]);

        const ops = construirOperaciones(municipios, horario, aire);
        if (ops.length) {
            const r = await Lectura.bulkWrite(ops, { ordered: false });
            resumen.lecturasGuardadas = r.upsertedCount + r.modifiedCount;
            resumen.lecturasNuevas = r.upsertedCount;
        }

        const ahora = Date.now();
        for (let i = 0; i < municipios.length; i++) {
            const m = municipios[i];
            const lectura = await Lectura.findOne({ municipio: m, fecha: { $lte: new Date(ahora) }, temperatura: { $ne: null } })
                .sort({ fecha: -1 }).lean();
            if (!lectura) continue;
            const recientes = await Lectura.find({ municipio: m, fecha: { $gt: new Date(ahora - 24 * MS_HORA), $lte: new Date(ahora) } })
                .select('lluviaMm').lean();
            const lluvia24hMm = Math.round(recientes.reduce((s, x) => s + (x.lluviaMm ?? 0), 0) * 10) / 10;
            const condiciones = evaluarLectura({ lectura, lluvia24hMm, diario: diarioDe(diario[i]) });
            const r = await sincronizarAlertas(m, condiciones);
            resumen.alertasCreadas += r.creadas;
            resumen.alertasActualizadas += r.actualizadas;
            resumen.alertasResueltas += r.resueltas;
        }
        Object.assign(estado, resumen, { ultimaEjecucion: new Date().toISOString(), ok: true, error: null });
        return { ok: true, ...resumen };
    } catch (err) {
        Object.assign(estado, { ultimaEjecucion: new Date().toISOString(), ok: false, error: err.message });
        console.error('Georriesgo Laguna: error al actualizar el clima:', err.message);
        return { ok: false, error: err.message };
    } finally {
        corriendo = false;
    }
}

// Crea o actualiza la alerta de sequía; con condicion=null suma una evaluación limpia y a las
// LIMPIAS_PARA_RESOLVER seguidas la resuelve (el ciclo de 30 minutos excluye 'sequia' a propósito)
export async function sincronizarSequia(municipio, condicion) {
    const res = { creadas: 0, actualizadas: 0, resueltas: 0 };
    const base = { origen: 'automatica', estatus: 'activa', municipio, claveRegla: 'sequia', simulada: { $ne: true } };

    if (!condicion) {
        await Alerta.updateMany(base, { $inc: { limpiasConsecutivas: 1 } });
        const r = await Alerta.updateMany(
            { ...base, limpiasConsecutivas: { $gte: LIMPIAS_PARA_RESOLVER } },
            { $set: { estatus: 'resuelta', fechaFin: new Date() } }
        );
        res.resueltas = r.modifiedCount;
        return res;
    }

    const datos = {
        titulo: `${condicion.titulo} en ${municipio}`, descripcion: condicion.descripcion,
        severidad: condicion.severidad, valores: condicion.valores, limpiasConsecutivas: 0
    };
    const actualizada = await Alerta.updateOne(base, { $set: datos });
    if (actualizada.matchedCount) {
        res.actualizadas = 1;
        return res;
    }
    const centro = CENTROS_MUNICIPIOS[municipio];
    try {
        await Alerta.create({
            ...datos, tipo: 'sequia', municipio, claveRegla: 'sequia',
            ubicacion: { type: 'Point', coordinates: [centro.lng, centro.lat] },
            origen: 'automatica', aprobacion: 'aprobada', estatus: 'activa', fuente: 'open-meteo', simulada: false
        });
        res.creadas = 1;
    } catch (err) {
        if (err.code !== 11000) throw err;
    }
    return res;
}

const hoyMonterrey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Monterrey' }).format(new Date());

// Evalúa la sequía de cada municipio monitoreado. Sin dato o sin histórico suficiente no toca alertas
export async function evaluarSequiaDiaria() {
    const resumen = { evaluados: 0, omitidos: 0, alertasCreadas: 0, alertasActualizadas: 0, alertasResueltas: 0 };
    try {
        const municipios = MUNICIPIOS_MONITOREADOS;
        const series = await obtenerLluviaDiaria(municipios);
        const fin = aFecha(Date.parse(`${hoyMonterrey()}T00:00:00Z`) - 86400000); // ayer: último día completo
        const { desde } = ventana(fin);

        for (let i = 0; i < municipios.length; i++) {
            const m = municipios[i];
            const dias = (series[i] ?? []).filter((d) => d.fecha >= desde && d.fecha <= fin);
            const completo = dias.length === SEQUIA.ventanaDias && dias.every((d) => d.lluviaMm !== null);
            const lluviaMm = completo ? dias.reduce((t, d) => t + d.lluviaMm, 0) : null;
            const docs = await HistoricoDiario.find({ municipio: m }).select('fecha lluviaMm -_id').lean();
            const { evaluable, condicion } = evaluarSequia({ lluviaMm, ...promedioHistorico(docs, fin) });
            if (!evaluable) {
                resumen.omitidos++;
                continue;
            }
            const r = await sincronizarSequia(m, condicion);
            resumen.evaluados++;
            resumen.alertasCreadas += r.creadas;
            resumen.alertasActualizadas += r.actualizadas;
            resumen.alertasResueltas += r.resueltas;
        }
        return { ok: true, ...resumen };
    } catch (err) {
        console.error('Georriesgo Laguna: error al evaluar la sequía:', err.message);
        return { ok: false, error: err.message, ...resumen };
    }
}
