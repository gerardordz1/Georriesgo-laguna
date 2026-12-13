import mongoose from 'mongoose';

const negocioSchema = new mongoose.Schema({
    nombre: {type: String, required: true, trim: true},
    giro: {type: String, default: 'General'},
    municipio: {
        type: String,
        required: true,
        enum: ['Torreón', 'Gómez Palacio', 'Lerdo', 'Matamoros', 'San Pedro de las Colonias', 
            'Mapimí', 'Tlahualilo', 'Cuencamé', 'Francisco I. Madero', 'Viesca', 'San Pedro del Gallo', ''],
    },
    telefono: String,
    descripcion: String,
    activo: {type: Boolean, default: true}
},
 {timestamps: true} // createdAt, updatedAt automáticos

);

export default mongoose.model('Negocio', negocioSchema);