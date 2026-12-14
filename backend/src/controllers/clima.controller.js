import Alerta from '../models/Alerta.js';
import Lectura from '../models/Lectura.js';
import { MUNICIPIOS_MONITOREADOS } from '../config/catalogos.js';
import HistoricoDiario from '../models/HistoricoDiario.js';
import { actualizarClima } from '../clima/job.js';

const ATRIBUCION = 'Datos meteorológicos: Open-Meteo.com. Calidad del aire: Copernicus Atmosphere Monitoring Service (CAMS) vía Open-Meteo.';

export async function actual(_req, res, next) {
    try {
        const ahora = new Date();
        const [lecturas, conteos] = await Promise.all([
            Promise.all(MUNICIPIOS_MONITOREADOS.map((municipio) =>
                Lectura.findOne({ municipio, fecha: { $lte: ahora }, temperatura: { $ne: null } })
                    .sort({ fecha: -1 }).select('-__v').lean())),
            Alerta.aggregate([
                { $match: { aprobacion: 'aprobada', estatus: 'activa', municipio: { $in: MUNICIPIOS_MONITOREADOS } } },
                { $group: { _id: '$municipio', total: { $sum: 1 } } }
            ])
        ]);
        const activas = Object.fromEntries(conteos.map((c) => [c._id, c.total]));
        const data = lecturas.filter(Boolean).map((l) => ({
            ...l,
            edadMinutos: Math.max(0, Math.round((ahora - l.fecha) / 60000)),
            alertasActivas: activas[l.municipio] ?? 0
        }));
        res.json({ data, atribucion: ATRIBUCION });
    } catch (err) {
        next(err);
    }
}

export async function actualizar(_req, res, next) {
    try {
        res.json({ data: await actualizarClima() });
    } catch (err) {
        next(err);
    }
}

export async function simular(req, res, next) {
    try {
        const { municipio, valores } = req.body;
        res.json({ data: await actualizarClima({ valoresSimulados: valores, municipio }) });
    } catch (err) {
        next(err);
    }
}

const MAX_DIAS_HISTORIAL = 3660;
const MS_DIA = 86400000;
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaValida = (f) => typeof f === 'string' && RE_FECHA.test(f) && new Date(`${f}T00:00:00Z`).toISOString().slice(0, 10) === f;
const aFecha = (ms) => new Date(ms).toISOString().slice(0, 10);
const redondear = (v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : null);

export async function historial(req, res, next) {
    try {
        const { municipio, desde: d, hasta: h } = req.query;
        const detalles = [];
        if (typeof municipio !== 'string' || !MUNICIPIOS_MONITOREADOS.includes(municipio)) {
            detalles.push({ campo: 'municipio', mensaje: `Requerido. Permitidos: ${MUNICIPIOS_MONITOREADOS.join(', ')}` });
        }
        for (const [campo, valor] of [['desde', d], ['hasta', h]]) {
            if (valor !== undefined && !fechaValida(valor)) detalles.push({ campo, mensaje: 'Debe ser una fecha válida YYYY-MM-DD' });
        }
        const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Monterrey' }).format(new Date());
        const hasta = h ?? hoy;
        const desde = d ?? aFecha(Date.parse(`${hasta}T00:00:00Z`) - 29 * MS_DIA);
        if (!detalles.length) {
            const dias = (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / MS_DIA + 1;
            if (dias < 1) detalles.push({ campo: 'desde', mensaje: 'No puede ser posterior a hasta' });
            else if (dias > MAX_DIAS_HISTORIAL) detalles.push({ campo: 'desde', mensaje: `El rango máximo es de ${MAX_DIAS_HISTORIAL} días` });
        }
        if (detalles.length) return res.status(400).json({ error: 'Parámetros inválidos', detalles });

        const [historico, lecturas] = await Promise.all([
            HistoricoDiario.find({ municipio, fecha: { $gte: desde, $lte: hasta } }).select('-_id fecha tmax tmin lluviaMm').lean(),
            Lectura.aggregate([
                { $match: {
                    municipio,
                    fecha: { $gte: new Date(Date.parse(`${desde}T00:00:00Z`) - MS_DIA), $lte: new Date(Date.parse(`${hasta}T00:00:00Z`) + 2 * MS_DIA) }
                } },
                { $addFields: { dia: { $dateToString: { format: '%Y-%m-%d', date: '$fecha', timezone: 'America/Monterrey' } } } },
                { $match: { dia: { $gte: desde, $lte: hasta } } },
                { $group: {
                    _id: '$dia',
                    tmax: { $max: '$temperatura' }, tmin: { $min: '$temperatura' },
                    lluviaMm: { $sum: '$lluviaMm' }, conLluvia: { $sum: { $cond: [{ $isNumber: '$lluviaMm' }, 1, 0] } },
                    rachaMaxKmh: { $max: '$rachasKmh' }, pm10Max: { $max: '$pm10' }, usAqiMax: { $max: '$usAqi' }
                } }
            ])
        ]);

        const dias = new Map();
        for (const l of lecturas) {
            dias.set(l._id, {
                fecha: l._id, tmax: l.tmax ?? null, tmin: l.tmin ?? null, lluviaMm: l.conLluvia ? redondear(l.lluviaMm) : null,
                rachaMaxKmh: l.rachaMaxKmh ?? null, pm10Max: l.pm10Max ?? null, usAqiMax: l.usAqiMax ?? null
            });
        }
        for (const x of historico) {
            const base = dias.get(x.fecha) ?? { fecha: x.fecha, rachaMaxKmh: null, pm10Max: null, usAqiMax: null };
            dias.set(x.fecha, { ...base, tmax: x.tmax ?? null, tmin: x.tmin ?? null, lluviaMm: x.lluviaMm ?? null });
        }
        const data = [...dias.values()].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
        res.json({ data, municipio, desde, hasta });
    } catch (err) {
        next(err);
    }
}
