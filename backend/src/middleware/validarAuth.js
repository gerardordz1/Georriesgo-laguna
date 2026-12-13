const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MSG_PASSWORD = 'La contraseña debe tener de 8 a 72 caracteres, con al menos una letra y un número';

export function passwordValida(p) {
    return typeof p === 'string' && p.length >= 8 && Buffer.byteLength(p) <= 72 &&
        /[A-Za-z]/.test(p) && /\d/.test(p);
}

function cuerpoInvalido(res) {
    return res.status(400).json({
        error: 'Datos inválidos',
        detalles: [{ campo: 'body', mensaje: 'Se esperaba un objeto JSON' }]
    });
}

function emailValido(e) {
    return typeof e === 'string' && e.trim().length <= 254 && EMAIL_RE.test(e.trim());
}

export function validarRegistro(req, res, next) {
    const b = req.body;
    if (!b || typeof b !== 'object' || Array.isArray(b)) return cuerpoInvalido(res);
    const detalles = [];
    const add = (campo, mensaje) => detalles.push({ campo, mensaje });

    if (typeof b.nombre !== 'string' || b.nombre.trim().length < 2 || b.nombre.trim().length > 60) {
        add('nombre', 'El nombre es obligatorio y debe tener de 2 a 60 caracteres');
    }
    if (!emailValido(b.email)) add('email', 'Email inválido');
    if (!passwordValida(b.password)) add('password', MSG_PASSWORD);

    if (detalles.length) return res.status(400).json({ error: 'Datos inválidos', detalles });
    next();
}

export function validarLogin(req, res, next) {
    const b = req.body;
    if (!b || typeof b !== 'object' || Array.isArray(b)) return cuerpoInvalido(res);
    const detalles = [];
    if (typeof b.email !== 'string' || !b.email.trim()) detalles.push({ campo: 'email', mensaje: 'El email es obligatorio' });
    if (typeof b.password !== 'string' || !b.password) detalles.push({ campo: 'password', mensaje: 'La contraseña es obligatoria' });

    if (detalles.length) return res.status(400).json({ error: 'Datos inválidos', detalles });
    next();
}
