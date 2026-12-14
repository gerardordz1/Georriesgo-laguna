import mongoose from 'mongoose';
import Alerta from '../models/Alerta.js';
import {
    TIPOS, SEVERIDADES, ESTATUS, ESTADOS, MUNICIPIOS_POR_ESTADO, CENTROS_MUNICIPIOS, MUNICIPIOS_MONITOREADOS,
    estadoDeMunicipio
} from '../config/catalogos.js';
import { construirFiltro, paginacion } from '../utils/filtrosAlertas.js';
import { moderacionActiva } from '../config/moderacion.js';
import { MAX_FOTOS, esImagenReal, borrarArchivos } from '../middleware/subirFotos.js';
import path from 'node:path';

const CAMPOS_PERMITIDOS = [
    'titulo', 'descripcion', 'tipo', 'severidad', 'municipio',
    'colonia', 'ubicacion', 'fechaInicio', 'fechaFin', 'estatus'
];

const NO_ENCONTRADA = { error: 'Alerta no encontrada' };
const YA_REVISADA = { error: 'La alerta ya fue revisada' };

function soloPermitidos(body) {
    const out = {};
    for (const k of CAMPOS_PERMITIDOS) {
        if (body[k] !== undefined) out[k] = body[k];
    }
    return out;
}

export function catalogos(_req, res) {
    res.json({
        data: {
            tipos: TIPOS,
            severidades: SEVERIDADES,
            estatus: ESTATUS,
            estados: ESTADOS,
            municipios: MUNICIPIOS_POR_ESTADO,
            centros: CENTROS_MUNICIPIOS,
            monitoreados: MUNICIPIOS_MONITOREADOS
        }
    });
}

// Conteo de alertas aprobadas y activas por severidad, tipo y municipio
export async function resumen(_req, res, next) {
    try {
        const agrupar = (campo) => [{ $group: { _id: `$${campo}`, n: { $sum: 1 } } }];
        const [r] = await Alerta.aggregate([
            { $match: { aprobacion: 'aprobada', estatus: 'activa' } },
            { $facet: {
                total: [{ $count: 'n' }],
                porSeveridad: agrupar('severidad'),
                porTipo: agrupar('tipo'),
                porMunicipio: agrupar('municipio')
            } }
        ]);
        const aObjeto = (filas) => Object.fromEntries(filas.map((f) => [f._id, f.n]));
        res.json({
            data: {
                total: r.total[0]?.n ?? 0,
                porSeveridad: aObjeto(r.porSeveridad),
                porTipo: aObjeto(r.porTipo),
                porMunicipio: aObjeto(r.porMunicipio)
            }
        });
    } catch (err) {
        next(err);
    }
}

// Ejecuta una consulta paginada. `base` fuerza condiciones que el query string no puede sobrescribir.
async function listarCon(req, res, next, { base, permitirAprobacion = false, orden = { fechaInicio: -1 }, poblar = false }) {
    try {
        const { filtro, errores } = construirFiltro(req.query, { permitirAprobacion });
        if (errores.length) return res.status(400).json({ error: errores.join('. ') });

        const consulta = { ...filtro, ...base };
        const { page, limit, skip } = paginacion(req.query);

        let busqueda = Alerta.find(consulta).sort(orden).skip(skip).limit(limit);
        if (poblar) busqueda = busqueda.populate('creadaPor', 'nombre email');
        const [data, total] = await Promise.all([busqueda, Alerta.countDocuments(consulta)]);
        res.json({ data, total, page, limit });
    } catch (err) {
        next(err);
    }
}

export function listar(req, res, next) {
    return listarCon(req, res, next, { base: { aprobacion: 'aprobada' } });
}

export function listarMias(req, res, next) {
    return listarCon(req, res, next, { base: { creadaPor: req.usuario._id }, permitirAprobacion: true });
}

export function listarPendientes(req, res, next) {
    return listarCon(req, res, next, {
        base: { aprobacion: 'pendiente' },
        orden: { createdAt: 1 },
        poblar: true
    });
}

export async function obtenerPorId(req, res, next) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json(NO_ENCONTRADA);
        const item = await Alerta.findById(req.params.id);
        if (!item) return res.status(404).json(NO_ENCONTRADA);

        if (item.aprobacion !== 'aprobada') {
            const u = req.usuario;
            const permitido = u && (u.rol === 'admin' || (item.creadaPor && item.creadaPor.equals(u._id)));
            if (!permitido) return res.status(404).json(NO_ENCONTRADA);
        }
        res.json({ data: item });
    } catch (err) {
        next(err);
    }
}

export async function crear(req, res, next) {
    try {
        const esAdmin = req.usuario.rol === 'admin';
        const item = await Alerta.create({
            ...soloPermitidos(req.body),
            origen: esAdmin ? 'admin' : 'usuario',
            aprobacion: esAdmin || !moderacionActiva ? 'aprobada' : 'pendiente',
            creadaPor: req.usuario._id
        });
        res.status(201).json({ data: item });
    } catch (err) {
        next(err);
    }
}

export async function actualizar(req, res, next) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json(NO_ENCONTRADA);
        const cambios = soloPermitidos(req.body);
        // los hooks de documento no corren en findByIdAndUpdate
        cambios.estado = estadoDeMunicipio(cambios.municipio);

        if (cambios.fechaFin && !cambios.fechaInicio) {
            const actual = await Alerta.findById(req.params.id).select('fechaInicio');
            if (!actual) return res.status(404).json(NO_ENCONTRADA);
            if (new Date(cambios.fechaFin) < actual.fechaInicio) {
                return res.status(400).json({
                    error: 'Datos inválidos',
                    detalles: [{ campo: 'fechaFin', mensaje: 'fechaFin debe ser mayor o igual a fechaInicio' }]
                });
            }
        }

        const item = await Alerta.findByIdAndUpdate(req.params.id, cambios, {
            new: true,
            runValidators: true
        });
        if (!item) return res.status(404).json(NO_ENCONTRADA);
        res.json({ data: item });
    } catch (err) {
        next(err);
    }
}

export async function eliminar(req, res, next) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json(NO_ENCONTRADA);
        const item = await Alerta.findByIdAndDelete(req.params.id);
        if (!item) return res.status(404).json(NO_ENCONTRADA);
        borrarArchivos(item.fotos);
        res.json({ ok: true, mensaje: 'Alerta eliminada' });
    } catch (err) {
        next(err);
    }
}

// Fotos opcionales: solo el creador o un admin; el límite de 3 se aplica de forma atómica
export async function agregarFotos(req, res, next) {
    const subidas = (req.files || []).map((f) => f.filename);
    const rechazar = (status, cuerpo) => { borrarArchivos(subidas); return res.status(status).json(cuerpo); };
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return rechazar(404, NO_ENCONTRADA);
        if (!subidas.length) {
            return rechazar(400, { error: 'Datos inválidos', detalles: [{ campo: 'fotos', mensaje: 'Adjunta al menos una imagen en el campo "fotos"' }] });
        }
        const item = await Alerta.findById(req.params.id).select('creadaPor fotos');
        if (!item) return rechazar(404, NO_ENCONTRADA);
        const u = req.usuario;
        if (u.rol !== 'admin' && !(item.creadaPor && item.creadaPor.equals(u._id))) {
            return rechazar(404, NO_ENCONTRADA);
        }
        if (!req.files.every((f) => esImagenReal(f.path))) {
            return rechazar(400, { error: 'Uno de los archivos no es una imagen válida' });
        }
        const actualizada = await Alerta.findOneAndUpdate(
            { _id: item._id, [`fotos.${MAX_FOTOS - subidas.length}`]: { $exists: false } },
            { $push: { fotos: { $each: subidas } } },
            { new: true }
        );
        if (!actualizada) return rechazar(400, { error: `Máximo ${MAX_FOTOS} fotos por alerta` });
        res.status(201).json({ data: actualizada });
    } catch (err) {
        borrarArchivos(subidas);
        next(err);
    }
}

export async function quitarFoto(req, res, next) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json(NO_ENCONTRADA);
        const item = await Alerta.findById(req.params.id).select('creadaPor fotos');
        if (!item) return res.status(404).json(NO_ENCONTRADA);
        const u = req.usuario;
        if (u.rol !== 'admin' && !(item.creadaPor && item.creadaPor.equals(u._id))) {
            return res.status(404).json(NO_ENCONTRADA);
        }
        const archivo = path.basename(req.params.archivo);
        if (!item.fotos.includes(archivo)) return res.status(404).json({ error: 'Foto no encontrada' });
        const actualizada = await Alerta.findByIdAndUpdate(item._id, { $pull: { fotos: archivo } }, { new: true });
        borrarArchivos([archivo]);
        res.json({ data: actualizada });
    } catch (err) {
        next(err);
    }
}

// Transición atómica pendiente -> aprobada/rechazada: 404 si no existe, 409 si ya fue revisada
async function revisar(req, res, next, cambios) {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) return res.status(404).json(NO_ENCONTRADA);
        const item = await Alerta.findOneAndUpdate(
            { _id: id, aprobacion: 'pendiente' },
            { ...cambios, revisadaPor: req.usuario._id, fechaRevision: new Date() },
            { new: true, runValidators: true }
        );
        if (item) return res.json({ data: item });
        const existe = await Alerta.exists({ _id: id });
        return res.status(existe ? 409 : 404).json(existe ? YA_REVISADA : NO_ENCONTRADA);
    } catch (err) {
        next(err);
    }
}

export function aprobar(req, res, next) {
    return revisar(req, res, next, { aprobacion: 'aprobada', $unset: { motivoRechazo: 1 } });
}

export function rechazar(req, res, next) {
    return revisar(req, res, next, { aprobacion: 'rechazada', motivoRechazo: req.body.motivo.trim() });
}

export async function resolver(req, res, next) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json(NO_ENCONTRADA);
        const item = await Alerta.findById(req.params.id);
        if (!item) return res.status(404).json(NO_ENCONTRADA);
        item.estatus = 'resuelta';
        if (!item.fechaFin) {
            const ahora = new Date();
            item.fechaFin = ahora < item.fechaInicio ? item.fechaInicio : ahora;
        }
        await item.save();
        res.json({ data: item });
    } catch (err) {
        next(err);
    }
}
