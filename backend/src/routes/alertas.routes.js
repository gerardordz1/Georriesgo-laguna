import { Router } from 'express';
import {
    catalogos,
    listar,
    obtenerPorId,
    crear,
    actualizar,
    eliminar
} from '../controllers/alertas.controller.js';
import { validarAlerta } from '../middleware/validarAlerta.js';

const router = Router();

router.get('/catalogos', catalogos);
router.get('/', listar);
router.get('/:id', obtenerPorId);
router.post('/', validarAlerta, crear);
router.put('/:id', validarAlerta, actualizar);
router.delete('/:id', eliminar);

export default router;
