import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES } from '../config/catalogos.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const usuarioSchema = new mongoose.Schema({
    nombre: { type: String, required: [true, 'El nombre es obligatorio'], trim: true, minlength: 2, maxlength: 60 },
    email: {
        type: String,
        required: [true, 'El email es obligatorio'],
        unique: true,
        lowercase: true,
        trim: true,
        match: [EMAIL_RE, 'Email inválido']
    },
    passwordHash: { type: String, required: true, select: false },
    rol: { type: String, enum: ROLES, default: 'usuario' }
}, { timestamps: true });

export function rondasBcrypt() {
    const n = parseInt(process.env.BCRYPT_ROUNDS, 10);
    return Number.isInteger(n) && n >= 4 && n <= 15 ? n : 10;
}

export function hashPassword(password) {
    return bcrypt.hash(password, rondasBcrypt());
}

// Requiere haber cargado passwordHash con .select('+passwordHash')
usuarioSchema.methods.compararPassword = function (password) {
    return bcrypt.compare(password, this.passwordHash);
};

usuarioSchema.methods.toPublico = function () {
    return { id: this._id, nombre: this.nombre, email: this.email, rol: this.rol };
};

usuarioSchema.set('toJSON', {
    transform: (_doc, ret) => {
        delete ret.passwordHash;
        return ret;
    }
});

export default mongoose.model('Usuario', usuarioSchema);
