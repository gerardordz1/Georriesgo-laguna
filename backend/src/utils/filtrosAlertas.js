import { TIPOS, SEVERIDADES, ESTATUS, ESTADOS, MUNICIPIOS, APROBACIONES, ORIGENES } from '../config/catalogos.js';

function escaparRegex(texto) {
    return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Construye el filtro de Mongo a partir del query string. Con permitirAprobacion
// se acepta ?aprobacion=; si no, se ignora por completo.
export function construirFiltro(q, { permitirAprobacion = false } = {}) {
    const filtro = {};
    const errores = [];

    const enums = [
        ['estado', ESTADOS], ['municipio', MUNICIPIOS], ['tipo', TIPOS],
        ['severidad', SEVERIDADES], ['estatus', ESTATUS], ['origen', ORIGENES]
    ];
    if (permitirAprobacion) enums.push(['aprobacion', APROBACIONES]);

    for (const [campo, lista] of enums) {
        if (q[campo] === undefined || q[campo] === '') continue;
        if (typeof q[campo] !== 'string' || !lista.includes(q[campo])) {
            errores.push(`${campo} inválido. Permitidos: ${lista.join(', ')}`);
        } else {
            filtro[campo] = q[campo];
        }
    }

    if (q.simulada !== undefined && q.simulada !== '') {
        if (q.simulada !== 'true' && q.simulada !== 'false') errores.push('simulada inválido. Permitidos: true, false');
        else filtro.simulada = q.simulada === 'true' ? true : { $ne: true };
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

    return { filtro, errores };
}

export function paginacion(q) {
    const page = Math.max(parseInt(q.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(q.limit, 10) || 50, 1), 200);
    return { page, limit, skip: (page - 1) * limit };
}
