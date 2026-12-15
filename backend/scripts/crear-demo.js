import 'dotenv/config';
import mongoose from 'mongoose';
import Usuario, { hashPassword } from '../src/models/Usuario.js';

// Usuarios de DEMOSTRACIÓN con contraseñas públicas (están en el README). Solo para desarrollo y pruebas:
// en producción se niega a correr salvo que se pase --forzar.
const DEMO = [
    { nombre: 'Admin Demo', email: 'admin@demo.local', password: 'Admin2026', rol: 'admin' },
    { nombre: 'Usuario Demo', email: 'usuario@demo.local', password: 'Usuario2026', rol: 'usuario' }
];

if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI en .env');
    process.exit(1);
}
if (process.env.NODE_ENV === 'production' && !process.argv.includes('--forzar')) {
    console.error('NODE_ENV=production: los usuarios demo tienen contraseña pública. Usa --forzar solo si lo necesitas para la demo y bórralos después.');
    process.exit(1);
}

try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    for (const d of DEMO) {
        const existente = await Usuario.findOne({ email: d.email });
        if (existente) {
            console.log(`${d.email} ya existe (${existente.rol}); no se modifica.`);
            continue;
        }
        await Usuario.create({ nombre: d.nombre, email: d.email, passwordHash: await hashPassword(d.password), rol: d.rol });
        console.log(`Creado ${d.rol}: ${d.email} / ${d.password}`);
    }
} catch (err) {
    console.error('Error:', err.message);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
