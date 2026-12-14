import cron from 'node-cron';
import Lectura from '../models/Lectura.js';
import { actualizarClima, evaluarSequiaDiaria } from './job.js';

const CRON_DEFECTO = '*/30 * * * *';
const FRESCURA_MS = 45 * 60000;
let tarea = null;
let tareaSequia = null;
let temporizador = null;

export const climaActivo = () => process.env.CLIMA_ACTIVO !== 'false';

async function ciclo() {
    try {
        await actualizarClima();
    } catch (err) {
        console.error('Georriesgo Laguna: falla en el ciclo de clima:', err.message);
    }
}

async function cicloSequia() {
    try {
        await evaluarSequiaDiaria();
    } catch (err) {
        console.error('Georriesgo Laguna: falla en la evaluación de sequía:', err.message);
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
    tareaSequia = cron.schedule('0 6 * * *', cicloSequia, { timezone: 'America/Monterrey' });

    temporizador = setTimeout(async () => {
        try {
            const reciente = await Lectura.exists({ updatedAt: { $gte: new Date(Date.now() - FRESCURA_MS) } });
            if (!reciente) await ciclo();
        } catch (err) {
            console.error('Georriesgo Laguna: falla en el ciclo inicial de clima:', err.message);
        }
    }, 10000);
    temporizador.unref();
    console.log(`Georriesgo Laguna: programador de clima activo (${expresion}); sequía diaria a las 06:00`);
}

export function detenerProgramador() {
    clearTimeout(temporizador);
    temporizador = null;
    if (tarea) {
        tarea.stop();
        tarea = null;
    }
    if (tareaSequia) {
        tareaSequia.stop();
        tareaSequia = null;
    }
}
