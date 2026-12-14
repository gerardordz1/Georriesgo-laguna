import mongoose from 'mongoose';
import { MUNICIPIOS_MONITOREADOS } from '../config/catalogos.js';

const historicoSchema = new mongoose.Schema({
    municipio: { type: String, required: true, enum: MUNICIPIOS_MONITOREADOS },
    fecha: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // día local 'YYYY-MM-DD'
    tmax: Number,
    tmin: Number,
    lluviaMm: Number,
    fuente: { type: String, default: 'era5' }
}, { timestamps: true, collection: 'historico_diario' });

historicoSchema.index({ municipio: 1, fecha: 1 }, { unique: true });

export default mongoose.model('HistoricoDiario', historicoSchema);
