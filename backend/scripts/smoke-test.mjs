import 'dotenv/config';

const BASE = `http://127.0.0.1:${process.env.PORT || 3000}`;
let fallos = 0;

async function req(metodo, ruta, cuerpo, raw) {
    const r = await fetch(BASE + ruta, {
        method: metodo,
        headers: cuerpo !== undefined ? { 'Content-Type': 'application/json' } : undefined,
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

try {
    let r = await req('GET', '/api/health');
    check('health', r.status === 200 && r.json?.ok === true && r.json?.mongo === 'conectado', JSON.stringify(r.json));

    r = await req('GET', '/api/alertas/catalogos');
    check('catalogos', r.status === 200 && r.json?.data?.tipos?.includes('tolvanera') && r.json?.data?.municipios?.Durango, JSON.stringify(r.json));

    r = await req('POST', '/api/alertas', { ...valida, estado: 'Durango', origen: 'usuario' });
    const id = r.json?.data?._id;
    check('POST válido 201 (estado calculado, origen ignorado)',
        r.status === 201 && r.json.data.estado === 'Coahuila' && r.json.data.origen === 'admin', JSON.stringify(r.json));

    r = await req('POST', '/api/alertas', { titulo: 'x', tipo: 'nada' });
    check('POST inválido 400', r.status === 400 && Array.isArray(r.json?.detalles) && r.json.detalles.length > 0, JSON.stringify(r.json));

    r = await req('POST', '/api/alertas', { ...valida, ubicacion: { type: 'Point', coordinates: [0, 0] } });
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

    r = await req('PUT', `/api/alertas/${id}`, { ...valida, severidad: 'alta', municipio: 'Lerdo', estatus: 'resuelta' });
    check('PUT', r.status === 200 && r.json.data.severidad === 'alta' && r.json.data.estado === 'Durango', JSON.stringify(r.json));

    r = await req('DELETE', `/api/alertas/${id}`);
    check('DELETE', r.status === 200 && r.json?.ok === true && r.json.mensaje === 'Alerta eliminada', JSON.stringify(r.json));
    r = await req('GET', `/api/alertas/${id}`);
    check('GET tras DELETE 404', r.status === 404, String(r.status));

    r = await req('GET', '/api/no-existe');
    check('ruta inexistente 404', r.status === 404, String(r.status));

    r = await req('POST', '/api/alertas', '{"titulo": ', true);
    check('JSON malformado 400', r.status === 400, String(r.status));
} catch (err) {
    console.error('❌ Error de conexión con la API:', err.message);
    fallos++;
}

console.log(fallos ? `\n${fallos} verificación(es) fallaron` : '\nSmoke test OK');
process.exit(fallos ? 1 : 0);
