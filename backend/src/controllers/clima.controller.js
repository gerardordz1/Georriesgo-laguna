import Alerta from '../models/Alerta.js';
import Lectura from '../models/Lectura.js';
import { MUNICIPIOS_MONITOREADOS } from '../config/catalogos.js';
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
