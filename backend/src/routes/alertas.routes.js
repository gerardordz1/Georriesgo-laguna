import { Router } from 'express';
import {
    catalogos,
    resumen,
    listar,
    listarMias,
    listarPendientes,
    obtenerPorId,
    crear,
    actualizar,
    eliminar,
    aprobar,
    rechazar,
    resolver,
    agregarFotos,
    quitarFoto
} from '../controllers/alertas.controller.js';
import { validarAlerta, validarMotivo } from '../middleware/validarAlerta.js';
import { subirFotos } from '../middleware/subirFotos.js';
import { autenticar, autenticarOpcional, requiereRol } from '../middleware/auth.js';

const router = Router();
const soloAdmin = [autenticar, requiereRol('admin')];

// Rutas fijas antes de /:id
router.get('/catalogos', catalogos);
router.get('/resumen', resumen);
router.get('/mias', autenticar, listarMias);
router.get('/pendientes', ...soloAdmin, listarPendientes);
router.get('/', listar);
router.get('/:id', autenticarOpcional, obtenerPorId);
router.post('/', autenticar, validarAlerta, crear);
router.post('/:id/fotos', autenticar, subirFotos, agregarFotos);
router.delete('/:id/fotos/:archivo', autenticar, quitarFoto);
router.put('/:id', ...soloAdmin, validarAlerta, actualizar);
router.delete('/:id', ...soloAdmin, eliminar);
router.patch('/:id/aprobar', ...soloAdmin, aprobar);
router.patch('/:id/rechazar', ...soloAdmin, validarMotivo, rechazar);
router.patch('/:id/resolver', ...soloAdmin, resolver);

export default router;
