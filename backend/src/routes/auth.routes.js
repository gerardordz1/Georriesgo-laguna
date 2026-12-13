import { Router } from 'express';
import { registro, login, me } from '../controllers/auth.controller.js';
import { validarRegistro, validarLogin } from '../middleware/validarAuth.js';
import { autenticar } from '../middleware/auth.js';

const router = Router();

router.post('/registro', validarRegistro, registro);
router.post('/login', validarLogin, login);
router.get('/me', autenticar, me);

export default router;
