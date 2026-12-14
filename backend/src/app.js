import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.routes.js';
import alertasRoutes from './routes/alertas.routes.js';
import climaRoutes from './routes/clima.routes.js';
import { climaActivo } from './clima/programador.js';
import { obtenerEstado } from './clima/job.js';
import { DIR_UPLOADS } from './middleware/subirFotos.js';
import { logger } from './middleware/logger.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler as authErrorHandler } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

const origenes = (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

app.use(express.json({ limit: '100kb' }));
app.use(logger);
app.use(cors({ origin: origenes }));

app.get('/api/health', (_req, res) => {
    const { ultimaEjecucion, ok } = obtenerEstado();
    res.status(200).json({
        ok: true,
        servicio: 'georriesgo-laguna',
        mongo: mongoose.connection.readyState === 1 ? 'conectado' : 'desconectado',
        clima: { activo: climaActivo(), ultimaEjecucion, ok },
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

if (process.env.NODE_ENV !== 'production') {
    app.get('/api/error-demo', (_req, _res, next) => {
        next(new Error('Falla controlada de demostración'));
    });
}

// Bajo /api para que el proxy de Nginx (/api -> Node) también cubra las fotos
app.use('/api/uploads', express.static(DIR_UPLOADS, {
    index: false,
    dotfiles: 'deny',
    setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff')
}));

app.use('/api/auth', authRoutes);
app.use('/api/alertas', alertasRoutes);
app.use('/api/clima', climaRoutes);

app.use(notFound);
app.use(authErrorHandler);
app.use(errorHandler);

export default app;
