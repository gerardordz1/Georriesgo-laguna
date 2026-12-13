import express from 'express';
import negociosRoutes from './routes/negocios.routes.js';
import { logger } from './middleware/logger.js';
import { notFound} from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { validarNegocio } from './middleware/validarNegocio.js';
import cors from 'cors';


const app = express();

app.use(express.json());
app.use(logger);
app.use(cors({origin: 'http://localhost:5173'}));


app.get('/api/health', (_req, res) => {
  res.status(200).json({ ok: true, servicio: 'directorio-laguna' });
});

app.get('/api/error-demo', (_req, _res, next) => {
  const error = new Error('Falla controlada de demostración');
  error.status = 500;
  next(error);
});

app.use('/api/negocios', negociosRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;