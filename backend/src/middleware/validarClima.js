import { MUNICIPIOS_MONITOREADOS } from '../config/catalogos.js';

// [mínimo, máximo] razonables de cada valor simulable
const RANGOS = {
    temperatura: [-60, 70], sensacion: [-80, 80], rachasKmh: [0, 300], pm10: [0, 5000], polvo: [0, 5000],
    lluviaMm: [0, 300], lluvia24hMm: [0, 1000], nieveCm: [0, 200], codigoClima: [0, 99], cape: [0, 10000], usAqi: [0, 500]
};

export function validarSimulacion(req, res, next) {
    const b = req.body;
    const detalles = [];
    const add = (campo, mensaje) => detalles.push({ campo, mensaje });

    if (!b || typeof b !== 'object' || Array.isArray(b)) {
        return res.status(400).json({ error: 'Datos inválidos', detalles: [{ campo: 'body', mensaje: 'Se esperaba un objeto JSON' }] });
    }
    if (!MUNICIPIOS_MONITOREADOS.includes(b.municipio)) {
        add('municipio', `Municipio no monitoreado. Permitidos: ${MUNICIPIOS_MONITOREADOS.join(', ')}`);
    }
    const v = b.valores;
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
        add('valores', 'Se esperaba un objeto con valores numéricos');
    } else {
        for (const [k, val] of Object.entries(v)) {
            if (!RANGOS[k]) add(`valores.${k}`, `Campo desconocido. Permitidos: ${Object.keys(RANGOS).join(', ')}`);
            else if (typeof val !== 'number' || !Number.isFinite(val) || val < RANGOS[k][0] || val > RANGOS[k][1]) {
                add(`valores.${k}`, `Debe ser un número entre ${RANGOS[k][0]} y ${RANGOS[k][1]}`);
            }
        }
        if (!Object.keys(v).length) add('valores', 'Indica al menos un valor');
    }
    if (detalles.length) return res.status(400).json({ error: 'Datos inválidos', detalles });
    next();
}
