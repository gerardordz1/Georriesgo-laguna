import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';

const PORT = process.env.PORT || 3000;

async function arrancar(){
    if (!process.env.MONGODB_URI) {
        throw new Error('Falta MONGODB_URI en .env');
    }
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB local conectado');
    
    app.listen(PORT, () => {
        console.log(`API Directorio Laguna en http://localhost:${PORT}`);
    });
}


arrancar().catch(err => {
    console.error('No se pudo iniciar: ', err.message);
    process.exit(1);
});




