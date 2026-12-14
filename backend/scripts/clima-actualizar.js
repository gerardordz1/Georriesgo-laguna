import 'dotenv/config';
import mongoose from 'mongoose';
import { actualizarClima } from '../src/clima/job.js';

if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI en .env');
    process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
const resumen = await actualizarClima();
console.log('Georriesgo Laguna: resumen del ciclo de clima');
console.log(JSON.stringify(resumen, null, 2));
await mongoose.disconnect();
process.exitCode = resumen.ok ? 0 : 1;
