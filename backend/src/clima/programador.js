import cron from 'node-cron';
import Lectura from '../models/Lectura.js';
import { actualizarClima } from './job.js';

const CRON_DEFECTO = '*/30 * * * *';
const FRESCURA_MS = 45 * 60000;
let tarea = null;
let temporizador = null;

export const climaActivo = () => process.env.CLIMA_ACTIVO !== 'false';

async function ciclo() {
    try {
        await actualizarClima();
    } catch (err) {
        console.error('Georriesgo Laguna: falla en el ciclo de clima:', err.message);
    }
}

export function iniciarProgramador() {
    if (!climaActivo() || tarea) return;
    let expresion = process.env.CLIMA_CRON || CRON_DEFECTO;
    if (!cron.validate(expresion)) {
        console.error(`Georriesgo Laguna: CLIMA_CRON inválida (${expresion}), se usa ${CRON_DEFECTO}`);
        expresion = CRON_DEFECTO;
    }
    tarea = cron.schedule(expresion, ciclo, { timezone: 'America/Monterrey' });

    temporizador = setTimeout(async () => {
        try {
            const reciente = await Lectura.exists({ updatedAt: { $gte: new Date(Date.now() - FRESCURA_MS) } });
            if (!reciente) await ciclo();
        } catch (err) {
            console.error('Georriesgo Laguna: falla en el ciclo inicial de clima:', err.message);
        }
    }, 10000);
    temporizador.unref();
    console.log(`Georriesgo Laguna: programador de clima activo (${expresion})`);
}

export function detenerProgramador() {
    clearTimeout(temporizador);
    temporizador = null;
    if (tarea) {
        tarea.stop();
        tarea = null;
    }
}
