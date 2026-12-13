import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.routes.js';
import alertasRoutes from './routes/alertas.routes.js';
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
    res.status(200).json({
        ok: true,
        servicio: 'georriesgo-laguna',
        mongo: mongoose.connection.readyState === 1 ? 'conectado' : 'desconectado',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

if (process.env.NODE_ENV !== 'production') {
    app.get('/api/error-demo', (_req, _res, next) => {
        next(new Error('Falla controlada de demostración'));
    });
}

app.use('/api/auth', authRoutes);
app.use('/api/alertas', alertasRoutes);

app.use(notFound);
app.use(authErrorHandler);
app.use(errorHandler);

export default app;
