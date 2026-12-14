import { Router } from 'express';
import { actual, actualizar, simular, historial } from '../controllers/clima.controller.js';
import { validarSimulacion } from '../middleware/validarClima.js';
import { autenticar, requiereRol } from '../middleware/auth.js';

const router = Router();
const soloAdmin = [autenticar, requiereRol('admin')];

router.get('/actual', actual);
router.get('/historial', historial);
router.post('/actualizar', ...soloAdmin, actualizar);
router.post('/simular', ...soloAdmin, validarSimulacion, simular);

export default router;
