import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import Usuario, { hashPassword } from '../models/Usuario.js';

// Se compara contra este hash cuando el email no existe, para igualar tiempos de respuesta
const HASH_FALSO = bcrypt.hashSync('contraseña-inexistente-1', 10);

function firmarToken(usuario) {
    return jwt.sign({ sub: String(usuario._id), rol: usuario.rol }, process.env.JWT_SECRET, {
        algorithm: 'HS256',
        expiresIn: process.env.JWT_EXPIRES_IN || '8h'
    });
}

export async function registro(req, res, next) {
    try {
        const { nombre, email, password } = req.body;
        const usuario = await Usuario.create({
            nombre,
            email,
            passwordHash: await hashPassword(password),
            rol: 'usuario'
        });
        res.status(201).json({ data: { usuario: usuario.toPublico() }, token: firmarToken(usuario) });
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ error: 'Ya existe una cuenta con ese email' });
        next(err);
    }
}

export async function login(req, res, next) {
    try {
        const { email, password } = req.body;
        const usuario = await Usuario.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
        const ok = usuario
            ? await usuario.compararPassword(password)
            : (await bcrypt.compare(password, HASH_FALSO), false);
        if (!ok) return res.status(401).json({ error: 'Credenciales inválidas' });
        res.json({ data: { usuario: usuario.toPublico() }, token: firmarToken(usuario) });
    } catch (err) {
        next(err);
    }
}

export function me(req, res) {
    res.json({ data: { usuario: req.usuario.toPublico() } });
}
