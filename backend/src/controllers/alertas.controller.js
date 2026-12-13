import mongoose from 'mongoose';
import Alerta from '../models/Alerta.js';
import {
    TIPOS, SEVERIDADES, ESTATUS, ESTADOS, MUNICIPIOS, MUNICIPIOS_POR_ESTADO, estadoDeMunicipio
} from '../config/catalogos.js';

const CAMPOS_PERMITIDOS = [
    'titulo', 'descripcion', 'tipo', 'severidad', 'municipio',
    'colonia', 'ubicacion', 'fechaInicio', 'fechaFin', 'estatus'
];

const NO_ENCONTRADA = { error: 'Alerta no encontrada' };

function soloPermitidos(body) {
    const out = {};
    for (const k of CAMPOS_PERMITIDOS) {
        if (body[k] !== undefined) out[k] = body[k];
    }
    return out;
}

function escaparRegex(texto) {
    return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function catalogos(_req, res) {
    res.json({
        data: {
            tipos: TIPOS,
            severidades: SEVERIDADES,
            estatus: ESTATUS,
            estados: ESTADOS,
            municipios: MUNICIPIOS_POR_ESTADO
        }
    });
}

export async function listar(req, res, next) {
    try {
        const q = req.query;
        const filtro = {};
        const errores = [];

        const enums = [
            ['estado', ESTADOS], ['municipio', MUNICIPIOS], ['tipo', TIPOS],
            ['severidad', SEVERIDADES], ['estatus', ESTATUS]
        ];
        for (const [campo, lista] of enums) {
            if (q[campo] === undefined || q[campo] === '') continue;
            if (typeof q[campo] !== 'string' || !lista.includes(q[campo])) {
                errores.push(`${campo} inválido. Permitidos: ${lista.join(', ')}`);
            } else {
                filtro[campo] = q[campo];
            }
        }

        const rango = {};
        for (const [param, op] of [['desde', '$gte'], ['hasta', '$lte']]) {
            if (q[param] === undefined || q[param] === '') continue;
            const f = new Date(q[param]);
            if (typeof q[param] !== 'string' || Number.isNaN(f.getTime())) {
                errores.push(`${param} inválido. Usa una fecha ISO (ej. 2026-01-31)`);
            } else {
                rango[op] = f;
            }
        }
        if (Object.keys(rango).length) filtro.fechaInicio = rango;

        if (q.q !== undefined && q.q !== '') {
            if (typeof q.q !== 'string') errores.push('q debe ser texto');
            else filtro.titulo = new RegExp(escaparRegex(q.q), 'i');
        }

        if (errores.length) return res.status(400).json({ error: errores.join('. ') });

        const page = Math.max(parseInt(q.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(q.limit, 10) || 50, 1), 200);

        const [data, total] = await Promise.all([
            Alerta.find(filtro).sort({ fechaInicio: -1 }).skip((page - 1) * limit).limit(limit),
            Alerta.countDocuments(filtro)
        ]);
        res.json({ data, total, page, limit });
    } catch (err) {
        next(err);
    }
}

export async function obtenerPorId(req, res, next) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json(NO_ENCONTRADA);
        const item = await Alerta.findById(req.params.id);
        if (!item) return res.status(404).json(NO_ENCONTRADA);
        res.json({ data: item });
    } catch (err) {
        next(err);
    }
}

export async function crear(req, res, next) {
    try {
        const item = await Alerta.create(soloPermitidos(req.body));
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
        res.json({ ok: true, mensaje: 'Alerta eliminada' });
    } catch (err) {
        next(err);
    }
}
