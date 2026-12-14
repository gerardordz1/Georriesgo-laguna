import 'dotenv/config';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import Usuario from '../src/models/Usuario.js';
import Alerta from '../src/models/Alerta.js';
import Lectura from '../src/models/Lectura.js';
import HistoricoDiario from '../src/models/HistoricoDiario.js';
import { moderacionActiva } from '../src/config/moderacion.js';

const BASE = `http://127.0.0.1:${process.env.PORT || 3000}`;
let fallos = 0;

async function req(metodo, ruta, cuerpo, raw, token) {
    const headers = {};
    if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const r = await fetch(BASE + ruta, {
        method: metodo,
        headers,
        body: cuerpo === undefined ? undefined : raw ? cuerpo : JSON.stringify(cuerpo)
    });
    return { status: r.status, json: await r.json().catch(() => null) };
}

function check(nombre, cond, extra = '') {
    console.log(`${cond ? '✅' : '❌'} ${nombre}${cond ? '' : ' ' + extra}`);
    if (!cond) fallos++;
}

const valida = {
    titulo: 'Smoke test: tolvanera',
    descripcion: 'Alerta de prueba',
    tipo: 'tolvanera',
    severidad: 'media',
    municipio: 'Torreón',
    ubicacion: { type: 'Point', coordinates: [-103.4, 25.54] }
};

// --- Datos temporales: se eliminan siempre en `limpiar` ---
const sufijo = crypto.randomBytes(6).toString('hex');
const emailAdmin = `admin-${sufijo}@smoke.test`;
const passAdmin = `Aa1-${crypto.randomBytes(12).toString('hex')}`;
const emailUsuario = `usuario-${sufijo}@smoke.test`;
const passUsuario = `Bb2-${crypto.randomBytes(12).toString('hex')}`;
let tokenAdmin;
const idsSimuladas = [];

async function limpiar() {
    const usuarios = await Usuario.find({ email: /@smoke\.test$/ }).select('_id');
    const ids = usuarios.map((u) => u._id);
    await Alerta.deleteMany({ $or: [{ creadaPor: { $in: ids } }, { titulo: /^Smoke test/ }, { _id: { $in: idsSimuladas } }] });
    await Usuario.deleteMany({ _id: { $in: ids } });
}

const FECHAS_PRUEBA = ['2001-03-10', '2001-03-11'];
async function limpiarHistorial() {
    await HistoricoDiario.deleteMany({ fecha: { $in: FECHAS_PRUEBA } });
    // 2001-03-11 06:00 UTC = 00:00 local (UTC-6), y 2001-03-11 18:00 UTC = 12:00 local
    await Lectura.deleteMany({ fecha: { $gte: new Date('2001-03-01T00:00:00Z'), $lt: new Date('2001-04-01T00:00:00Z') } });
}

async function fase3B() {
    console.log('\n--- Fase 3B: historial ---');
    const url = (q) => `/api/clima/historial?${new URLSearchParams(q)}`;
    let r = await req('GET', '/api/clima/historial');
    check('historial sin municipio 400', r.status === 400 && r.json?.detalles?.[0]?.campo === 'municipio', JSON.stringify(r.json));
    r = await req('GET', url({ municipio: 'Mapimí' }));
    check('historial municipio no monitoreado 400', r.status === 400, String(r.status));
    r = await req('GET', url({ municipio: 'Torreón', desde: '2000-01-01', hasta: '2026-01-01' }));
    check('historial rango > 3660 días 400', r.status === 400, JSON.stringify(r.json));
    r = await req('GET', url({ municipio: 'Torreón', desde: '2025-02-30', hasta: '2025-03-01' }));
    check('historial fecha inexistente 400', r.status === 400, String(r.status));
    r = await req('GET', url({ municipio: 'Torreón', desde: 'ayer' }));
    check('historial fecha inválida 400', r.status === 400, String(r.status));
    r = await req('GET', url({ municipio: 'Torreón', desde: '2025-03-02', hasta: '2025-03-01' }));
    check('historial desde > hasta 400', r.status === 400, String(r.status));
    r = await req('GET', url({ municipio: 'Torreón' }));
    check('historial por defecto 200 (≤ 30 días, ascendente)', r.status === 200 && Array.isArray(r.json?.data) && r.json.data.length <= 30 &&
        r.json.data.every((x, i, a) => i === 0 || a[i - 1].fecha < x.fecha), JSON.stringify(r.json)?.slice(0, 200));

    await limpiarHistorial();
    await HistoricoDiario.create({ municipio: 'Torreón', fecha: '2001-03-10', tmax: 30, tmin: 12, lluviaMm: 2.5 });
    await Lectura.create([
        { municipio: 'Torreón', fecha: new Date('2001-03-10T18:00:00Z'), temperatura: 99, rachasKmh: 40, pm10: 60, usAqi: 80 },
        { municipio: 'Torreón', fecha: new Date('2001-03-11T07:00:00Z'), temperatura: 20, lluviaMm: 1, rachasKmh: 25, usAqi: 50 },
        { municipio: 'Torreón', fecha: new Date('2001-03-11T18:00:00Z'), temperatura: 28, lluviaMm: 0.5, rachasKmh: 35, pm10: 90, usAqi: 70 }
    ]);
    r = await req('GET', url({ municipio: 'Torreón', desde: '2001-03-10', hasta: '2001-03-11' }));
    const [d10, d11] = r.json?.data ?? [];
    check('historial combina histórico y lecturas', r.status === 200 && r.json.data.length === 2 &&
        d10.fecha === '2001-03-10' && d10.tmax === 30 && d10.tmin === 12 && d10.lluviaMm === 2.5 &&
        d10.rachaMaxKmh === 40 && d10.pm10Max === 60 && d10.usAqiMax === 80, JSON.stringify(r.json));
    check('historial día sin histórico usa lecturas (zona America/Monterrey)', d11?.fecha === '2001-03-11' && d11.tmax === 28 &&
        d11.tmin === 20 && d11.lluviaMm === 1.5 && d11.rachaMaxKmh === 35 && d11.pm10Max === 90 && d11.usAqiMax === 70, JSON.stringify(d11));
    r = await req('GET', url({ municipio: 'Lerdo', desde: '2001-03-10', hasta: '2001-03-11' }));
    check('historial sin datos 200 vacío', r.status === 200 && r.json?.data?.length === 0, JSON.stringify(r.json));
    await limpiarHistorial();
}

async function fase4Fotos() {
    console.log('\n--- Fase 4: fotos opcionales ---');
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    const form = (...archivos) => {
        const f = new FormData();
        for (const [nombre, buf, tipo] of archivos) f.append('fotos', new Blob([buf], { type: tipo }), nombre);
        return f;
    };
    const subir = async (id, f, token) => {
        const r = await fetch(`${BASE}/api/alertas/${id}/fotos`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: f });
        return { status: r.status, json: await r.json().catch(() => null) };
    };
    const registrar = async (n) => (await req('POST', '/api/auth/registro', { nombre: `Fotos ${n}`, email: `fotos-${n}-${sufijo}@smoke.test`, password: passUsuario })).json?.token;
    const tokenA = await registrar('a');
    const tokenB = await registrar('b');

    let r = await req('POST', '/api/alertas', { ...valida, titulo: 'Smoke test: con fotos' }, undefined, tokenA);
    const id = r.json?.data?._id;
    check('alerta sin fotos se crea igual (fotos opcionales)', r.status === 201 && Array.isArray(r.json.data.fotos) && r.json.data.fotos.length === 0, JSON.stringify(r.json));

    r = await subir(id, form(['a.png', PNG, 'image/png']));
    check('subir foto sin token 401', r.status === 401, String(r.status));
    r = await subir(id, form(['a.png', PNG, 'image/png']), tokenB);
    check('subir foto de alerta ajena 404', r.status === 404, String(r.status));
    r = await subir(id, form(['a.txt', Buffer.from('hola'), 'text/plain']), tokenA);
    check('archivo no imagen 400', r.status === 400, JSON.stringify(r.json));
    r = await subir(id, form(['falsa.png', Buffer.from('no soy una imagen....'), 'image/png']), tokenA);
    check('mimetype falso (sin firma de imagen) 400', r.status === 400, JSON.stringify(r.json));
    r = await subir(id, form(['grande.png', Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]), 'image/png']), tokenA);
    check('foto mayor a 3 MB 400', r.status === 400, JSON.stringify(r.json));

    r = await subir(id, form(['a.png', PNG, 'image/png'], ['b.png', PNG, 'image/png']), tokenA);
    const fotos = r.json?.data?.fotos ?? [];
    check('subir 2 fotos 201', r.status === 201 && fotos.length === 2 && fotos.every((f) => /^[0-9a-f-]{36}\.png$/.test(f)), JSON.stringify(r.json));

    const g = await fetch(`${BASE}/api/uploads/${fotos[0]}`);
    check('la foto se sirve en /api/uploads', g.status === 200 && g.headers.get('content-type') === 'image/png' &&
        g.headers.get('x-content-type-options') === 'nosniff');

    r = await subir(id, form(['c.png', PNG, 'image/png'], ['d.png', PNG, 'image/png']), tokenA);
    check('superar 3 fotos en total 400', r.status === 400, JSON.stringify(r.json));
    r = await req('GET', `/api/alertas/${id}`, undefined, undefined, tokenA);
    check('tras el rechazo siguen 2 fotos', r.json?.data?.fotos?.length === 2);

    r = await req('DELETE', `/api/alertas/${id}/fotos/${fotos[0]}`, undefined, undefined, tokenB);
    check('quitar foto ajena 404', r.status === 404, String(r.status));
    r = await req('DELETE', `/api/alertas/${id}/fotos/${fotos[0]}`, undefined, undefined, tokenA);
    check('quitar foto propia 200', r.status === 200 && r.json.data.fotos.length === 1, JSON.stringify(r.json));
    const g2 = await fetch(`${BASE}/api/uploads/${fotos[0]}`);
    check('la foto quitada ya no se sirve', g2.status === 404, String(g2.status));
    const traversal = await fetch(`${BASE}/api/uploads/..%2F..%2Fpackage.json`);
    check('uploads no permite salir de la carpeta', traversal.status !== 200, String(traversal.status));

    r = await req('PUT', `/api/alertas/${id}`, { ...valida, titulo: 'Smoke test: con fotos', fotos: ['x.png'] }, undefined, tokenAdmin);
    check('PUT ignora "fotos" del body', r.status === 200 && r.json.data.fotos.length === 1 && r.json.data.fotos[0] === fotos[1], JSON.stringify(r.json));

    r = await req('DELETE', `/api/alertas/${id}`, undefined, undefined, tokenAdmin);
    await new Promise((ok) => setTimeout(ok, 200));
    const g3 = await fetch(`${BASE}/api/uploads/${fotos[1]}`);
    check('borrar la alerta borra su archivo', r.status === 200 && g3.status === 404, String(g3.status));
}

async function fase2() {
    console.log('\n--- Fase 2: autenticación y moderación ---');
    const sinHash = (...respuestas) => respuestas.every((x) => !JSON.stringify(x).includes('passwordHash'));
    let r;

    r = await req('POST', '/api/auth/registro', { nombre: 'Usuario Smoke', email: emailUsuario, password: passUsuario, rol: 'admin' });
    const tokenReg = r.json?.token;
    check('registro 201 con rol usuario (ignora rol del body)',
        r.status === 201 && r.json?.data?.usuario?.rol === 'usuario' && !!tokenReg, JSON.stringify(r.json));
    const rReg = r;

    r = await req('POST', '/api/auth/registro', { nombre: 'Otro', email: emailUsuario.toUpperCase(), password: passUsuario });
    check('registro duplicado 409', r.status === 409, String(r.status));

    r = await req('POST', '/api/auth/registro', { nombre: 'Débil', email: `debil-${sufijo}@smoke.test`, password: 'abcdefgh' });
    check('contraseña débil 400', r.status === 400 && r.json?.detalles?.[0]?.campo === 'password', JSON.stringify(r.json));

    r = await req('POST', '/api/auth/login', { email: emailUsuario, password: passUsuario });
    const tokenUsuario = r.json?.token;
    check('login correcto con token', r.status === 200 && !!tokenUsuario && r.json?.data?.usuario?.email === emailUsuario, JSON.stringify(r.json));
    const rLogin = r;

    r = await req('POST', '/api/auth/login', { email: emailUsuario, password: 'incorrecta1' });
    const malPass = r;
    r = await req('POST', '/api/auth/login', { email: `noexiste-${sufijo}@smoke.test`, password: 'incorrecta1' });
    check('login incorrecto 401 con mensaje genérico (email existente o no)',
        malPass.status === 401 && r.status === 401 &&
        malPass.json?.error === 'Credenciales inválidas' && r.json?.error === 'Credenciales inválidas',
        `${malPass.status}/${r.status}`);

    r = await req('GET', '/api/auth/me');
    check('/me sin token 401', r.status === 401, String(r.status));
    r = await req('GET', '/api/auth/me', undefined, undefined, tokenUsuario);
    check('/me con token 200', r.status === 200 && r.json?.data?.usuario?.email === emailUsuario, JSON.stringify(r.json));
    check('ninguna respuesta incluye passwordHash', sinHash(rReg.json, rLogin.json, r.json));

    r = await req('POST', '/api/alertas', { ...valida, titulo: 'Smoke test: sin token' });
    check('POST alerta sin token 401', r.status === 401, String(r.status));

    const creadaPor = rReg.json?.data?.usuario?.id;
    // Con moderación activa idU queda pendiente; apagada, se publica directo.
    // Las pruebas de revisión usan alertas pendientes creadas con Mongoose para funcionar en ambos modos.
    const crearPendiente = async (titulo) =>
        (await Alerta.create({ ...valida, titulo, origen: 'usuario', aprobacion: 'pendiente', creadaPor }))._id.toString();

    r = await req('POST', '/api/alertas', { ...valida, titulo: 'Smoke test: de usuario', origen: 'admin', aprobacion: 'aprobada', creadaPor: '64b7f0f0f0f0f0f0f0f0f0f0', motivoRechazo: 'x' }, undefined, tokenUsuario);
    const idU = r.json?.data?._id;
    const esperada = moderacionActiva ? 'pendiente' : 'aprobada';
    check(`POST como usuario queda ${esperada} (MODERACION_ALERTAS ${moderacionActiva ? 'activa' : 'apagada'})`,
        r.status === 201 && r.json.data.aprobacion === esperada && r.json.data.origen === 'usuario' &&
        r.json.data.creadaPor === creadaPor && !r.json.data.motivoRechazo, JSON.stringify(r.json));

    const idPend = await crearPendiente('Smoke test: pendiente a revisar');

    r = await req('GET', '/api/alertas?q=Smoke%20test&aprobacion=pendiente');
    const publica = r.json?.data?.some((a) => a._id === idU);
    check(`alerta de usuario ${moderacionActiva ? 'NO' : 'SÍ'} aparece en lista pública (ignora ?aprobacion)`,
        r.status === 200 && publica === !moderacionActiva && r.json.data.every((a) => a.aprobacion === 'aprobada'), JSON.stringify(r.json)?.slice(0, 200));

    r = await req('GET', '/api/alertas/mias', undefined, undefined, tokenUsuario);
    check('alerta propia SÍ aparece en /mias', r.status === 200 && r.json.data.some((a) => a._id === idU), JSON.stringify(r.json)?.slice(0, 200));
    r = await req('GET', '/api/alertas/mias');
    check('/mias sin token 401', r.status === 401, String(r.status));

    r = await req('GET', `/api/alertas/${idPend}`);
    check('GET /:id de pendiente ajena (visitante) 404', r.status === 404, String(r.status));
    r = await req('GET', `/api/alertas/${idPend}`, undefined, undefined, tokenAdmin);
    check('GET /:id de pendiente: admin 200', r.status === 200, String(r.status));
    r = await req('GET', `/api/alertas/${idPend}`, undefined, undefined, tokenUsuario);
    check('GET /:id de pendiente: creador 200', r.status === 200, String(r.status));

    r = await req('GET', '/api/alertas/pendientes', undefined, undefined, tokenUsuario);
    check('usuario 403 en /pendientes', r.status === 403 && r.json?.error === 'No tienes permiso para esta acción', String(r.status));
    r = await req('PATCH', `/api/alertas/${idPend}/aprobar`, undefined, undefined, tokenUsuario);
    check('usuario 403 en aprobar', r.status === 403, String(r.status));
    r = await req('PUT', `/api/alertas/${idPend}`, valida, undefined, tokenUsuario);
    check('usuario 403 en PUT', r.status === 403, String(r.status));
    r = await req('DELETE', `/api/alertas/${idPend}`, undefined, undefined, tokenUsuario);
    check('usuario 403 en DELETE', r.status === 403, String(r.status));

    r = await req('GET', '/api/alertas/pendientes', undefined, undefined, tokenAdmin);
    const enPend = r.json?.data?.find((a) => a._id === idPend);
    check('admin ve la alerta en /pendientes (creadaPor poblado)',
        r.status === 200 && enPend?.creadaPor?.email === emailUsuario && enPend.creadaPor.passwordHash === undefined, JSON.stringify(r.json)?.slice(0, 200));

    r = await req('PATCH', `/api/alertas/${idPend}/aprobar`, undefined, undefined, tokenAdmin);
    check('admin aprueba', r.status === 200 && r.json.data.aprobacion === 'aprobada' && !!r.json.data.revisadaPor && !!r.json.data.fechaRevision, JSON.stringify(r.json));
    r = await req('GET', '/api/alertas?q=Smoke%20test');
    check('aprobada aparece en lista pública', r.json?.data?.some((a) => a._id === idPend), JSON.stringify(r.json)?.slice(0, 200));
    r = await req('PATCH', `/api/alertas/${idPend}/aprobar`, undefined, undefined, tokenAdmin);
    check('aprobar de nuevo 409', r.status === 409, String(r.status));

    const idR = await crearPendiente('Smoke test: a rechazar');
    r = await req('PATCH', `/api/alertas/${idR}/rechazar`, {}, undefined, tokenAdmin);
    check('rechazar sin motivo 400', r.status === 400, String(r.status));
    r = await req('PATCH', `/api/alertas/${idR}/rechazar`, { motivo: 'Reporte duplicado' }, undefined, tokenAdmin);
    check('rechazar con motivo 200', r.status === 200 && r.json.data.aprobacion === 'rechazada' && r.json.data.motivoRechazo === 'Reporte duplicado', JSON.stringify(r.json));
    r = await req('GET', `/api/alertas/${idR}`);
    check('rechazada no es pública (404)', r.status === 404, String(r.status));

    r = await req('PATCH', `/api/alertas/${idPend}/resolver`, undefined, undefined, tokenAdmin);
    check('admin resuelve', r.status === 200 && r.json.data.estatus === 'resuelta' && !!r.json.data.fechaFin, JSON.stringify(r.json));

    r = await req('POST', '/api/alertas', { ...valida, titulo: 'Smoke test: de admin' }, undefined, tokenAdmin);
    check('POST como admin queda aprobada con origen admin',
        r.status === 201 && r.json.data.aprobacion === 'aprobada' && r.json.data.origen === 'admin', JSON.stringify(r.json));

    r = await req('GET', '/api/auth/me', undefined, undefined, 'token.basura.xyz');
    check('token basura 401', r.status === 401, String(r.status));
    r = await req('GET', `/api/alertas/${idU}`, undefined, undefined, 'token.basura.xyz');
    check('token basura en ruta opcional 401', r.status === 401, String(r.status));
}

async function fase3A() {
    console.log('\n--- Fase 3A: clima y alertas automáticas ---');
    let r = await req('GET', '/api/clima/actual');
    check('/api/clima/actual 200 con atribución', r.status === 200 && Array.isArray(r.json?.data) &&
        /Open-Meteo/.test(r.json?.atribucion ?? ''), JSON.stringify(r.json)?.slice(0, 200));

    r = await req('GET', '/api/alertas/resumen');
    const d = r.json?.data;
    check('/api/alertas/resumen 200 con estructura', r.status === 200 && Number.isInteger(d?.total) &&
        ['porSeveridad', 'porTipo', 'porMunicipio'].every((k) => d[k] && typeof d[k] === 'object'), JSON.stringify(r.json)?.slice(0, 200));

    r = await req('GET', '/api/alertas/catalogos');
    check('catalogos incluye centros y monitoreados', r.json?.data?.centros?.['Torreón']?.radioKm === 30 &&
        r.json.data.monitoreados?.includes('Torreón'), JSON.stringify(r.json)?.slice(0, 200));

    const sim = { municipio: 'Torreón', valores: { temperatura: 44 } };
    r = await req('POST', '/api/clima/simular', sim);
    check('simular sin token 401', r.status === 401, String(r.status));
    r = await req('POST', '/api/clima/actualizar');
    check('actualizar sin token 401', r.status === 401, String(r.status));

    r = await req('POST', '/api/auth/login', { email: emailUsuario, password: passUsuario });
    const tokenUsuario = r.json?.token;
    r = await req('POST', '/api/clima/simular', sim, undefined, tokenUsuario);
    check('simular con usuario normal 403', r.status === 403, String(r.status));
    r = await req('POST', '/api/clima/actualizar', undefined, undefined, tokenUsuario);
    check('actualizar con usuario normal 403', r.status === 403, String(r.status));

    r = await req('POST', '/api/clima/simular', { municipio: 'Mapimí', valores: { temperatura: 44 } }, undefined, tokenAdmin);
    check('simular municipio no monitoreado 400', r.status === 400, String(r.status));
    r = await req('POST', '/api/clima/simular', { municipio: 'Torreón', valores: { temperatura: 'caliente', x: 1 } }, undefined, tokenAdmin);
    check('simular con valores inválidos 400', r.status === 400 && r.json?.detalles?.length === 2, JSON.stringify(r.json));

    const filtro = { simulada: true, municipio: 'Torreón', claveRegla: 'calor_extremo', estatus: 'activa' };
    const previas = await Alerta.countDocuments(filtro);
    check('sin alerta simulada previa de calor_extremo en Torreón', previas === 0, `quedan ${previas} de corridas anteriores`);
    if (previas) return;

    r = await req('POST', '/api/clima/simular', sim, undefined, tokenAdmin);
    check('simular con admin 200', r.status === 200 && r.json?.data?.alertasCreadas === 1, JSON.stringify(r.json));
    const creadas = await Alerta.find(filtro);
    idsSimuladas.push(...creadas.map((a) => a._id));
    const alerta = creadas[0];
    check('crea alerta calor_extremo simulada y automática', creadas.length === 1 && alerta.origen === 'automatica' &&
        alerta.aprobacion === 'aprobada' && alerta.fuente === 'open-meteo' && alerta.titulo.startsWith('[SIMULACIÓN] '));

    r = await req('GET', '/api/alertas?simulada=true&tipo=calor_extremo&municipio=Torre%C3%B3n');
    check('la alerta simulada aparece en la lista pública', r.status === 200 && r.json.data.some((a) => a._id === String(alerta?._id)),
        JSON.stringify(r.json)?.slice(0, 200));
    r = await req('GET', '/api/alertas?origen=automatica&simulada=false&q=Torre');
    check('filtro simulada=false excluye la simulada', r.status === 200 && !r.json.data.some((a) => a._id === String(alerta?._id)));

    r = await req('POST', '/api/clima/simular', { municipio: 'Torreón', valores: { temperatura: 46 } }, undefined, tokenAdmin);
    const tras = await Alerta.find(filtro);
    check('simular otra vez NO duplica (misma alerta, severidad actualizada)', r.status === 200 && r.json?.data?.alertasActualizadas === 1 &&
        tras.length === 1 && String(tras[0]._id) === String(alerta?._id) && tras[0].severidad === 'critica', JSON.stringify(r.json));

    r = await req('POST', '/api/alertas', { ...valida, titulo: 'Smoke test: punto en Mapimí', ubicacion: { type: 'Point', coordinates: [-103.85, 25.83] } }, undefined, tokenUsuario);
    check('POST de usuario con punto en Mapimí y municipio Torreón 400', r.status === 400 &&
        r.json?.detalles?.some((x) => x.campo === 'ubicacion' && x.mensaje === 'El punto queda fuera del municipio elegido'), JSON.stringify(r.json));

    r = await req('POST', '/api/alertas', { ...valida, titulo: 'Smoke test: punto lejano dentro de Torreón', ubicacion: { type: 'Point', coordinates: [-103.007, 24.803] } }, undefined, tokenUsuario);
    check('POST con punto a ~90 km del centro pero dentro del polígono de Torreón 201', r.status === 201, JSON.stringify(r.json));

    r = await req('GET', '/api/health');
    check('health incluye clima', r.json?.clima && 'activo' in r.json.clima && 'ultimaEjecucion' in r.json.clima, JSON.stringify(r.json));
}

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
await Usuario.create({
    nombre: 'Admin Smoke',
    email: emailAdmin,
    passwordHash: await bcrypt.hash(passAdmin, 4),
    rol: 'admin'
});

try {
    tokenAdmin = (await req('POST', '/api/auth/login', { email: emailAdmin, password: passAdmin })).json?.token;
    check('login admin temporal', !!tokenAdmin);

    let r = await req('GET', '/api/health');
    check('health', r.status === 200 && r.json?.ok === true && r.json?.mongo === 'conectado', JSON.stringify(r.json));

    r = await req('GET', '/api/alertas/catalogos');
    check('catalogos', r.status === 200 && r.json?.data?.tipos?.includes('tolvanera') && r.json?.data?.municipios?.Durango, JSON.stringify(r.json));

    r = await req('POST', '/api/alertas', { ...valida, estado: 'Durango', origen: 'usuario' }, undefined, tokenAdmin);
    const id = r.json?.data?._id;
    check('POST válido 201 (estado calculado, origen ignorado)',
        r.status === 201 && r.json.data.estado === 'Coahuila' && r.json.data.origen === 'admin', JSON.stringify(r.json));

    r = await req('POST', '/api/alertas', { titulo: 'x', tipo: 'nada' }, undefined, tokenAdmin);
    check('POST inválido 400', r.status === 400 && Array.isArray(r.json?.detalles) && r.json.detalles.length > 0, JSON.stringify(r.json));

    r = await req('POST', '/api/alertas', { ...valida, ubicacion: { type: 'Point', coordinates: [0, 0] } }, undefined, tokenAdmin);
    check('POST fuera de BBOX 400', r.status === 400, String(r.status));

    r = await req('GET', '/api/alertas');
    check('GET lista', r.status === 200 && Array.isArray(r.json?.data) && r.json.total >= 1 && r.json.page === 1, JSON.stringify(r.json)?.slice(0, 200));

    r = await req('GET', '/api/alertas?municipio=Torre%C3%B3n&tipo=tolvanera');
    check('filtros municipio+tipo', r.status === 200 && r.json.data.length >= 1 &&
        r.json.data.every((a) => a.municipio === 'Torreón' && a.tipo === 'tolvanera'), JSON.stringify(r.json)?.slice(0, 200));

    r = await req('GET', '/api/alertas?estado=Coahuila&severidad=media&q=smoke');
    check('filtros estado+severidad+q', r.status === 200 && r.json.data.some((a) => a._id === id), JSON.stringify(r.json)?.slice(0, 200));

    r = await req('GET', '/api/alertas?tipo=marciano');
    check('filtro fuera de catálogo 400', r.status === 400, String(r.status));

    r = await req('GET', `/api/alertas/${id}`);
    check('GET detalle', r.status === 200 && r.json?.data?._id === id, JSON.stringify(r.json));

    r = await req('GET', '/api/alertas/64b7f0f0f0f0f0f0f0f0f0f0');
    check('id inexistente 404', r.status === 404, String(r.status));
    r = await req('GET', '/api/alertas/no-es-un-id');
    check('id inválido 404', r.status === 404, String(r.status));

    r = await req('PUT', `/api/alertas/${id}`, { ...valida, severidad: 'alta', municipio: 'Lerdo', ubicacion: { type: 'Point', coordinates: [-103.525, 25.539] }, estatus: 'resuelta' }, undefined, tokenAdmin);
    check('PUT', r.status === 200 && r.json.data.severidad === 'alta' && r.json.data.estado === 'Durango', JSON.stringify(r.json));

    r = await req('DELETE', `/api/alertas/${id}`, undefined, undefined, tokenAdmin);
    check('DELETE', r.status === 200 && r.json?.ok === true && r.json.mensaje === 'Alerta eliminada', JSON.stringify(r.json));
    r = await req('GET', `/api/alertas/${id}`);
    check('GET tras DELETE 404', r.status === 404, String(r.status));

    r = await req('GET', '/api/no-existe');
    check('ruta inexistente 404', r.status === 404, String(r.status));

    r = await req('POST', '/api/alertas', '{"titulo": ', true, tokenAdmin);
    check('JSON malformado 400', r.status === 400, String(r.status));

    await fase2();
    await fase3A();
    await fase3B();
    await fase4Fotos();
} catch (err) {
    console.error('❌ Error de conexión con la API:', err.message);
    fallos++;
} finally {
    await limpiarHistorial().catch(() => {});
    await limpiar().catch((e) => {
        console.error('❌ No se pudo limpiar los datos de prueba:', e.message);
        fallos++;
    });
    await mongoose.disconnect();
}

console.log(fallos ? `\n${fallos} verificación(es) fallaron` : '\nSmoke test OK');
process.exit(fallos ? 1 : 0);
