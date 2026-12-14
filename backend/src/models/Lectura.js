import mongoose from 'mongoose';
import { MUNICIPIOS_MONITOREADOS } from '../config/catalogos.js';

const lecturaSchema = new mongoose.Schema({
    municipio: { type: String, required: true, enum: MUNICIPIOS_MONITOREADOS },
    fecha: { type: Date, required: true }, // hora en UTC
    temperatura: Number,
    sensacion: Number,
    humedad: Number,
    lluviaMm: Number,
    nieveCm: Number,
    rachasKmh: Number,
    codigoClima: Number,
    cape: Number,
    visibilidadM: Number,
    pm10: Number,
    pm25: Number,
    polvo: Number,
    ozono: Number,
    usAqi: Number,
    fuente: { type: String, default: 'open-meteo' }
}, { timestamps: true });

lecturaSchema.index({ municipio: 1, fecha: 1 }, { unique: true });
lecturaSchema.index({ fecha: -1 });

export default mongoose.model('Lectura', lecturaSchema);
