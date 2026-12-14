import mongoose from 'mongoose';
import {
    TIPOS, SEVERIDADES, ESTATUS, ORIGENES, APROBACIONES,
    MUNICIPIOS, ESTADOS, estadoDeMunicipio, dentroDeBBox
} from '../config/catalogos.js';

const alertaSchema = new mongoose.Schema({
    titulo: { type: String, required: [true, 'El título es obligatorio'], trim: true, minlength: 3, maxlength: 120 },
    descripcion: { type: String, trim: true, maxlength: 1000 },
    tipo: { type: String, required: true, enum: TIPOS },
    severidad: { type: String, required: true, enum: SEVERIDADES },
    municipio: { type: String, required: true, enum: MUNICIPIOS },
    estado: { type: String, enum: ESTADOS },
    colonia: { type: String, trim: true },
    ubicacion: {
        type: { type: String, enum: ['Point'], default: 'Point', required: true },
        coordinates: {
            type: [Number],
            required: true,
            validate: {
                validator: (c) => Array.isArray(c) && c.length === 2 && dentroDeBBox(c[0], c[1]),
                message: 'Las coordenadas [lng, lat] deben estar dentro de la Comarca Lagunera'
            }
        }
    },
    fechaInicio: { type: Date, default: Date.now },
    fechaFin: {
        type: Date,
        validate: {
            validator(v) {
                if (!v) return true;
                const inicio = typeof this.get === 'function' ? this.get('fechaInicio') : this.fechaInicio;
                return !inicio || v >= inicio;
            },
            message: 'fechaFin debe ser mayor o igual a fechaInicio'
        }
    },
    estatus: { type: String, enum: ESTATUS, default: 'activa' },
    origen: { type: String, enum: ORIGENES, default: 'admin' },
    aprobacion: { type: String, enum: APROBACIONES, default: 'aprobada' },
    motivoRechazo: String,
    // Nombres de archivo en backend/uploads (opcionales; se suben por POST /alertas/:id/fotos)
    fotos: {
        type: [String],
        default: [],
        validate: { validator: (f) => f.length <= 3, message: 'Máximo 3 fotos por alerta' }
    },
    creadaPor: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
    revisadaPor: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
    fechaRevision: Date,
    // Campos de alertas automáticas (nunca se aceptan desde la API pública)
    claveRegla: String,
    fuente: { type: String, default: 'manual' },
    valores: mongoose.Schema.Types.Mixed,
    simulada: { type: Boolean, default: false },
    limpiasConsecutivas: { type: Number, default: 0 }
}, { timestamps: true });

alertaSchema.pre('validate', function () {
    this.estado = estadoDeMunicipio(this.municipio) || undefined;
});

alertaSchema.index({ ubicacion: '2dsphere' });
alertaSchema.index({ municipio: 1, tipo: 1, estatus: 1 });
alertaSchema.index({ fechaInicio: -1 });
alertaSchema.index({ aprobacion: 1, fechaInicio: -1 });
alertaSchema.index({ creadaPor: 1 });
// Una sola alerta automática activa por municipio y regla
alertaSchema.index(
    { municipio: 1, claveRegla: 1 },
    { unique: true, partialFilterExpression: { origen: 'automatica', estatus: 'activa' } }
);

export default mongoose.model('Alerta', alertaSchema);
