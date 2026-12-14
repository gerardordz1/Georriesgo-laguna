import { TIPOS, SEVERIDADES, ESTATUS, MUNICIPIOS, CENTROS_MUNICIPIOS, dentroDeBBox } from '../config/catalogos.js';
import { haversineKm } from '../utils/geo.js';

function fechaValida(v) {
    return !Number.isNaN(new Date(v).getTime());
}

export function validarMotivo(req, res, next) {
    const m = req.body?.motivo;
    if (typeof m !== 'string' || m.trim().length < 3 || m.trim().length > 300) {
        return res.status(400).json({
            error: 'Datos inválidos',
            detalles: [{ campo: 'motivo', mensaje: 'El motivo es obligatorio y debe tener de 3 a 300 caracteres' }]
        });
    }
    next();
}

export function validarAlerta(req, res, next) {
    const b = req.body;
    const detalles = [];
    const add = (campo, mensaje) => detalles.push({ campo, mensaje });

    if (!b || typeof b !== 'object' || Array.isArray(b)) {
        return res.status(400).json({ error: 'Datos inválidos', detalles: [{ campo: 'body', mensaje: 'Se esperaba un objeto JSON' }] });
    }
    const presente = (k) => b[k] !== undefined && b[k] !== null && b[k] !== '';

    if (typeof b.titulo !== 'string' || b.titulo.trim().length < 3 || b.titulo.trim().length > 120) {
        add('titulo', 'El título es obligatorio y debe tener de 3 a 120 caracteres');
    }
    if (b.descripcion !== undefined && (typeof b.descripcion !== 'string' || b.descripcion.length > 1000)) {
        add('descripcion', 'La descripción debe ser texto de máximo 1000 caracteres');
    }
    const enums = [['tipo', TIPOS], ['severidad', SEVERIDADES], ['municipio', MUNICIPIOS]];
    for (const [campo, lista] of enums) {
        if (!presente(campo)) add(campo, `${campo} es obligatorio`);
        else if (!lista.includes(b[campo])) add(campo, `Valor inválido. Permitidos: ${lista.join(', ')}`);
    }
    if (b.estatus !== undefined && !ESTATUS.includes(b.estatus)) {
        add('estatus', `Valor inválido. Permitidos: ${ESTATUS.join(', ')}`);
    }

    const c = b.ubicacion?.coordinates;
    if (!b.ubicacion) add('ubicacion', 'La ubicación es obligatoria');
    else if (b.ubicacion.type !== 'Point' || !Array.isArray(c) || c.length !== 2 ||
        typeof c[0] !== 'number' || typeof c[1] !== 'number') {
        add('ubicacion', "Debe ser { type: 'Point', coordinates: [lng, lat] }");
    } else if (!dentroDeBBox(c[0], c[1])) {
        add('ubicacion', 'Las coordenadas están fuera de la Comarca Lagunera (lat 24.6 a 26.4, lng -104.5 a -102.5)');
    } else if (CENTROS_MUNICIPIOS[b.municipio]) {
        const centro = CENTROS_MUNICIPIOS[b.municipio];
        if (haversineKm(c[1], c[0], centro.lat, centro.lng) > centro.radioKm) {
            add('ubicacion', 'El punto queda fuera del municipio elegido');
        }
    }

    for (const campo of ['fechaInicio', 'fechaFin']) {
        if (presente(campo) && !fechaValida(b[campo])) add(campo, 'Fecha inválida (usa formato ISO)');
    }
    if (presente('fechaInicio') && presente('fechaFin') && fechaValida(b.fechaInicio) && fechaValida(b.fechaFin) &&
        new Date(b.fechaFin) < new Date(b.fechaInicio)) {
        add('fechaFin', 'fechaFin debe ser mayor o igual a fechaInicio');
    }
    if (detalles.length) return res.status(400).json({ error: 'Datos inválidos', detalles });
    next();
}
