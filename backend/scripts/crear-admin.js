import 'dotenv/config';
import readline from 'node:readline/promises';
import mongoose from 'mongoose';
import Usuario, { hashPassword } from '../src/models/Usuario.js';
import { passwordValida, MSG_PASSWORD } from '../src/middleware/validarAuth.js';

if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI en .env');
    process.exit(1);
}
if (!process.stdin.isTTY) {
    console.error('Este script es interactivo: ejecútalo desde una terminal (npm run crear-admin).');
    process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

// Lee la contraseña sin mostrarla: se silencia la salida mientras se teclea
function preguntarOculto(texto) {
    return new Promise((resolve) => {
        const salidaOriginal = rl._writeToOutput;
        process.stdout.write(texto);
        rl._writeToOutput = () => {};
        rl.question('').then((r) => {
            rl._writeToOutput = salidaOriginal;
            process.stdout.write('\n');
            resolve(r);
        });
    });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

    const email = (await rl.question('Email: ')).trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw new Error('Email inválido');

    const existente = await Usuario.findOne({ email });
    if (existente) {
        if (existente.rol === 'admin') {
            console.log(`${email} ya es admin. Nada que hacer.`);
        } else {
            const r = (await rl.question(`${email} ya existe como '${existente.rol}'. ¿Promover a admin? (s/N): `)).trim().toLowerCase();
            if (r === 's' || r === 'si' || r === 'sí') {
                existente.rol = 'admin';
                await existente.save();
                console.log(`Usuario ${email} promovido a admin.`);
            } else {
                console.log('Sin cambios.');
            }
        }
    } else {
        const nombre = (await rl.question('Nombre: ')).trim();
        if (nombre.length < 2 || nombre.length > 60) throw new Error('El nombre debe tener de 2 a 60 caracteres');

        const password = await preguntarOculto('Contraseña: ');
        if (!passwordValida(password)) throw new Error(MSG_PASSWORD);
        const confirmacion = await preguntarOculto('Confirma la contraseña: ');
        if (password !== confirmacion) throw new Error('Las contraseñas no coinciden');

        await Usuario.create({ nombre, email, passwordHash: await hashPassword(password), rol: 'admin' });
        console.log(`Admin ${email} creado.`);
    }
} catch (err) {
    console.error('Error:', err.message);
    process.exitCode = 1;
} finally {
    rl.close();
    await mongoose.disconnect();
}
