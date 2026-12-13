import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Usuario from '../models/Usuario.js';

const NO_AUTENTICADO = { error: 'Autenticación requerida' };
const TOKEN_INVALIDO = { error: 'Token inválido o expirado' };

// Devuelve el usuario, null (sin token) o false (token inválido)
async function resolverUsuario(req) {
    const cabecera = req.headers.authorization;
    if (!cabecera) return null;
    const [esquema, token] = cabecera.split(' ');
    if (esquema !== 'Bearer' || !token) return false;
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (!mongoose.isValidObjectId(payload.sub)) return false;
    return (await Usuario.findById(payload.sub)) || false;
}

export async function autenticar(req, res, next) {
    try {
        const usuario = await resolverUsuario(req);
        if (usuario === null) return res.status(401).json(NO_AUTENTICADO);
        if (usuario === false) return res.status(401).json(TOKEN_INVALIDO);
        req.usuario = usuario;
        next();
    } catch (err) {
        next(err);
    }
}

export async function autenticarOpcional(req, res, next) {
    try {
        const usuario = await resolverUsuario(req);
        if (usuario === false) return res.status(401).json(TOKEN_INVALIDO);
        req.usuario = usuario;
        next();
    } catch (err) {
        next(err);
    }
}

export function requiereRol(...roles) {
    return (req, res, next) => {
        if (!req.usuario || !roles.includes(req.usuario.rol)) {
            return res.status(403).json({ error: 'No tienes permiso para esta acción' });
        }
        next();
    };
}

export function errorHandler(err, _req, res, next) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError' || err.name === 'NotBeforeError') {
        return res.status(401).json(TOKEN_INVALIDO);
    }
    next(err);
}
