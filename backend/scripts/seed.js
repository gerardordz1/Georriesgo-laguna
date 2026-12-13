import 'dotenv/config';
import mongoose from 'mongoose';
import Alerta from '../src/models/Alerta.js';

const d = (dias) => new Date(Date.now() - dias * 86400000);
const p = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat] });

const alertas = [
    { titulo: 'Tolvanera reduce visibilidad en Torreón', descripcion: 'Vientos del oeste levantan polvo; visibilidad menor a 500 m en periférico.', tipo: 'tolvanera', severidad: 'alta', municipio: 'Torreón', colonia: 'Centro', ubicacion: p(-103.4068, 25.5428), fechaInicio: d(0.2) },
    { titulo: 'Calor extremo en Gómez Palacio', descripcion: 'Temperaturas máximas superiores a 42 °C.', tipo: 'calor_extremo', severidad: 'critica', municipio: 'Gómez Palacio', colonia: 'Centro', ubicacion: p(-103.4979, 25.5629), fechaInicio: d(1) },
    { titulo: 'Inundación por lluvia en Lerdo', descripcion: 'Calles anegadas en la zona centro tras tormenta.', tipo: 'inundacion', severidad: 'alta', municipio: 'Lerdo', ubicacion: p(-103.5256, 25.5381), fechaInicio: d(3) },
    { titulo: 'Incendio de pastizal en Matamoros', descripcion: 'Incendio de pastizal cerca de la carretera a Torreón.', tipo: 'incendio', severidad: 'media', municipio: 'Matamoros', ubicacion: p(-103.2253, 25.5311), fechaInicio: d(2) },
    { titulo: 'Sequía prolongada en Tlahualilo', descripcion: 'Bajo nivel de agua en canales de riego.', tipo: 'sequia', severidad: 'alta', municipio: 'Tlahualilo', ubicacion: p(-103.4422, 26.1086), fechaInicio: d(30) },
    { titulo: 'Helada matutina en Cuencamé', descripcion: 'Temperaturas bajo cero en zonas agrícolas.', tipo: 'helada', severidad: 'media', municipio: 'Cuencamé', ubicacion: p(-103.6944, 24.8733), fechaInicio: d(20), fechaFin: d(19), estatus: 'resuelta' },
    { titulo: 'Granizo en Francisco I. Madero', descripcion: 'Caída de granizo con daños menores en cultivos.', tipo: 'granizo', severidad: 'media', municipio: 'Francisco I. Madero', ubicacion: p(-103.2733, 25.7783), fechaInicio: d(12), fechaFin: d(12), estatus: 'resuelta' },
    { titulo: 'Tormenta eléctrica en San Pedro de las Colonias', descripcion: 'Actividad eléctrica y lluvia fuerte durante la noche.', tipo: 'tormenta_electrica', severidad: 'baja', municipio: 'San Pedro de las Colonias', ubicacion: p(-102.9856, 25.7569), fechaInicio: d(5), estatus: 'resuelta', fechaFin: d(4.9) },
    { titulo: 'Viento fuerte en Viesca', descripcion: 'Rachas de hasta 70 km/h.', tipo: 'viento_fuerte', severidad: 'media', municipio: 'Viesca', ubicacion: p(-102.8003, 25.3436), fechaInicio: d(1.5) },
    { titulo: 'Mala calidad del aire en Torreón', descripcion: 'Índice de calidad del aire en nivel malo por partículas.', tipo: 'calidad_aire', severidad: 'media', municipio: 'Torreón', colonia: 'Torreón Jardín', ubicacion: p(-103.4450, 25.5370), fechaInicio: d(0.5) },
    { titulo: 'Ola de calor en Mapimí', descripcion: 'Varios días consecutivos sobre 40 °C.', tipo: 'ola_de_calor', severidad: 'alta', municipio: 'Mapimí', ubicacion: p(-103.8497, 25.8244), fechaInicio: d(7) },
    { titulo: 'Falla de suministro de agua en San Pedro del Gallo', descripcion: 'Desabasto por falla en pozo; se atiende con pipas.', tipo: 'agua', severidad: 'baja', municipio: 'San Pedro del Gallo', ubicacion: p(-104.3000, 25.5600), fechaInicio: d(9), fechaFin: d(8), estatus: 'resuelta' }
];

// Alertas enviadas por usuarios, para la demo del panel de moderación
const usuario = { origen: 'usuario', creadaPor: null };
alertas.push(
    { ...usuario, aprobacion: 'pendiente', titulo: 'Calles inundadas en colonia Torreón Jardín', descripcion: 'Reporte ciudadano: agua acumulada a la altura de las banquetas.', tipo: 'inundacion', severidad: 'media', municipio: 'Torreón', colonia: 'Torreón Jardín', ubicacion: p(-103.4300, 25.5300), fechaInicio: d(0.1) },
    { ...usuario, aprobacion: 'pendiente', titulo: 'Poste caído por viento en Lerdo', descripcion: 'Un poste obstruye el paso en la calle principal.', tipo: 'viento_fuerte', severidad: 'alta', municipio: 'Lerdo', ubicacion: p(-103.5200, 25.5400), fechaInicio: d(0.3) },
    { ...usuario, aprobacion: 'pendiente', titulo: 'Humo de quema agrícola en Viesca', descripcion: 'Columna de humo visible desde la carretera.', tipo: 'calidad_aire', severidad: 'baja', municipio: 'Viesca', ubicacion: p(-102.8000, 25.3400), fechaInicio: d(0.5) },
    { ...usuario, aprobacion: 'rechazada', motivoRechazo: 'Reporte duplicado: ya existe una alerta vigente para esta zona.', titulo: 'Tolvanera en Gómez Palacio', descripcion: 'Polvo en suspensión en el centro.', tipo: 'tolvanera', severidad: 'media', municipio: 'Gómez Palacio', ubicacion: p(-103.5000, 25.5600), fechaInicio: d(1.5) }
);

if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI en .env');
    process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
if (process.argv.includes('--reset')) {
    const { deletedCount } = await Alerta.deleteMany({});
    console.log(`Georriesgo Laguna: ${deletedCount} alertas eliminadas (--reset)`);
}
const creadas = await Alerta.insertMany(alertas);
console.log(`Georriesgo Laguna: ${creadas.length} alertas insertadas`);
await mongoose.disconnect();
