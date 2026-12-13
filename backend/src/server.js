import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';

async function arrancar() {
    if (!process.env.MONGODB_URI) {
        throw new Error('Falta MONGODB_URI en .env');
    }
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    console.log('Georriesgo Laguna: MongoDB conectado');

    const server = app.listen(PORT, HOST, () => {
        console.log(`API Georriesgo Laguna en http://${HOST}:${PORT}`);
    });

    let cerrando = false;
    const cerrar = (senal) => {
        if (cerrando) return;
        cerrando = true;
        console.log(`Georriesgo Laguna: ${senal} recibido, cerrando...`);
        server.close(async () => {
            await mongoose.disconnect();
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 10000).unref();
    };
    process.on('SIGINT', () => cerrar('SIGINT'));
    process.on('SIGTERM', () => cerrar('SIGTERM'));
}

arrancar().catch((err) => {
    console.error('Georriesgo Laguna: no se pudo iniciar:', err.message);
    process.exit(1);
});
