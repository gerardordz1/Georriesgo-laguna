import 'dotenv/config';
import mongoose from 'mongoose';
import HistoricoDiario from '../src/models/HistoricoDiario.js';
import { MUNICIPIOS_MONITOREADOS } from '../src/config/catalogos.js';
import { obtenerHistoricoDiario } from '../src/clima/openMeteo.js';

const ESPERA_MS = 2000;
const BLOQUE = 1000;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const valida = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f ?? '') && new Date(`${f}T00:00:00Z`).toISOString().slice(0, 10) === f;
const arg = (nombre) => process.argv.find((a) => a.startsWith(`--${nombre}=`))?.split('=')[1];

const desde = arg('desde') ?? '2005-01-01';
const hasta = arg('hasta') ?? new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
if (!valida(desde) || !valida(hasta) || desde > hasta) {
    console.error('Uso: npm run clima:historico -- [--desde=YYYY-MM-DD] [--hasta=YYYY-MM-DD] (desde <= hasta)');
    process.exit(1);
}
if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI en .env');
    process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
console.log(`Georriesgo Laguna: backfill ERA5 ${desde} a ${hasta}`);
let fallos = 0;
for (let i = 0; i < MUNICIPIOS_MONITOREADOS.length; i++) {
    const municipio = MUNICIPIOS_MONITOREADOS[i];
    if (i > 0) await dormir(ESPERA_MS);
    try {
        const filas = (await obtenerHistoricoDiario(municipio, desde, hasta))
            .filter((f) => f.tmax !== null || f.tmin !== null || f.lluviaMm !== null);
        let escritos = 0;
        for (let j = 0; j < filas.length; j += BLOQUE) {
            const ops = filas.slice(j, j + BLOQUE).map((f) => ({
                updateOne: {
                    filter: { municipio, fecha: f.fecha },
                    update: { $set: { tmax: f.tmax, tmin: f.tmin, lluviaMm: f.lluviaMm, fuente: 'era5' } },
                    upsert: true
                }
            }));
            await HistoricoDiario.bulkWrite(ops, { ordered: false });
            escritos += ops.length;
            console.log(`  ${municipio}: ${escritos}/${filas.length} días`);
        }
        console.log(`✅ ${municipio}: ${filas.length} días procesados (${i + 1}/${MUNICIPIOS_MONITOREADOS.length})`);
    } catch (err) {
        fallos++;
        console.error(`❌ ${municipio}: ${err.message}`);
    }
}
console.log(`Total en historico_diario: ${await HistoricoDiario.countDocuments()}`);
await mongoose.disconnect();
process.exitCode = fallos ? 1 : 0;
