import assert from 'node:assert/strict';
import { evaluarLectura } from '../src/clima/reglas.js';
import { evaluarSequia, promedioHistorico } from '../src/clima/sequia.js';
import { haversineKm, puntoEnMunicipio } from '../src/utils/geo.js';

let n = 0;
const ev = (lectura, extra = {}) => evaluarLectura({ lectura, ...extra });
const sev = (res, clave) => res.find((r) => r.claveRegla === clave)?.severidad ?? null;
function prueba(nombre, fn) {
    fn();
    n++;
    console.log(`✅ ${nombre}`);
}
// [valor, severidad esperada]: debajo, en y encima del umbral
function escala(nombre, campo, clave, casos, extra) {
    prueba(nombre, () => {
        for (const [valor, esperada] of casos) {
            assert.equal(sev(ev({ [campo]: valor }, extra), clave), esperada, `${campo}=${valor}`);
        }
    });
}
const dias = (tmax, tmin) => tmax.map((t, i) => ({ fecha: `2026-01-0${i + 1}`, tmax: t, tmin: tmin?.[i] ?? 20 }));

escala('calor_extremo', 'temperatura', 'calor_extremo',
    [[39.9, null], [40, 'media'], [43, 'alta'], [44.9, 'alta'], [45, 'critica'], [50, 'critica']]);
escala('frio_extremo', 'sensacion', 'frio_extremo',
    [[3.1, null], [3, 'media'], [0, 'alta'], [-4.9, 'alta'], [-5, 'critica']]);
escala('helada', 'temperatura', 'helada', [[0.1, null], [0, 'media'], [-2.9, 'media'], [-3, 'alta']]);
escala('viento_fuerte', 'rachasKmh', 'viento_fuerte',
    [[59.9, null], [60, 'media'], [75, 'alta'], [90, 'critica']]);
escala('lluvia_intensa', 'lluviaMm', 'lluvia_intensa',
    [[9.9, null], [10, 'media'], [20, 'alta'], [40, 'critica']]);
escala('calidad_aire', 'usAqi', 'calidad_aire', [[100, null], [101, 'media'], [151, 'alta'], [201, 'critica']]);
escala('nieve', 'nieveCm', 'nieve', [[0, null], [0.5, 'media'], [1.9, 'media'], [2, 'alta']]);
escala('tormenta_electrica', 'codigoClima', 'tormenta_electrica',
    [[80, null], [95, 'media'], [96, 'critica'], [97, 'alta'], [99, 'critica']]);

prueba('inundacion por lluvia en 24 h', () => {
    for (const [v, e] of [[49.9, null], [50, 'alta'], [80, 'critica']]) {
        assert.equal(sev(ev({}, { lluvia24hMm: v }), 'inundacion'), e, `lluvia24h=${v}`);
    }
});

prueba('tolvanera exige rachas y partículas', () => {
    const base = { rachasKmh: 50, pm10: 100 };
    assert.equal(sev(ev(base), 'tolvanera'), 'media');
    assert.equal(sev(ev({ rachasKmh: 49.9, pm10: 500 }), 'tolvanera'), null);
    assert.equal(sev(ev({ rachasKmh: 70, pm10: 99 }), 'tolvanera'), null);
    assert.equal(sev(ev({ rachasKmh: 65, polvo: 50 }), 'tolvanera'), 'alta');
    assert.equal(sev(ev({ rachasKmh: 80, polvo: 80 }), 'tolvanera'), 'critica');
    assert.equal(sev(ev({ rachasKmh: 90, pm10: null, polvo: null }), 'tolvanera'), null);
});

prueba('granizo exige tormenta y CAPE', () => {
    assert.equal(sev(ev({ codigoClima: 95, cape: 1999 }), 'granizo'), null);
    assert.equal(sev(ev({ codigoClima: 95, cape: 2000 }), 'granizo'), 'media');
    assert.equal(sev(ev({ codigoClima: 97, cape: 3000 }), 'granizo'), 'alta');
    assert.equal(sev(ev({ codigoClima: 3, cape: 5000 }), 'granizo'), null);
    assert.equal(sev(ev({ codigoClima: 94, cape: 5000 }), 'granizo'), null);
    assert.match(ev({ codigoClima: 95, cape: 2500 }).find((r) => r.claveRegla === 'granizo').titulo, /estimado/);
});

prueba('ola_de_calor con 2 y 3 días', () => {
    assert.equal(sev(ev({}, { diario: dias([30, 30, 41, 41, 30]) }), 'ola_de_calor'), null);
    assert.equal(sev(ev({}, { diario: dias([30, 30, 41, 41, 41]) }), 'ola_de_calor'), 'media');
    assert.equal(sev(ev({}, { diario: dias([41, 41, 41, 30, 30]) }), 'ola_de_calor'), 'media');
    assert.equal(sev(ev({}, { diario: dias([30, 41, 41, 41, 30]) }), 'ola_de_calor'), 'media');
    assert.equal(sev(ev({}, { diario: dias([30, 43, 44, 45, 30]) }), 'ola_de_calor'), 'alta');
    assert.equal(sev(ev({}, { diario: dias([41, 41, 30, 41, 41]) }), 'ola_de_calor'), null);
});

prueba('ola_de_frio con 2 y 3 días (tipo frio_extremo)', () => {
    const f = (tmin) => dias([20, 20, 20, 20, 20], tmin);
    assert.equal(sev(ev({}, { diario: f([9, 9, 5, 5, 9]) }), 'ola_de_frio'), null);
    const r = ev({}, { diario: f([9, 9, 5, 5, 5]) });
    assert.equal(sev(r, 'ola_de_frio'), 'media');
    assert.equal(r[0].tipo, 'frio_extremo');
    assert.equal(sev(ev({}, { diario: f([2, 1, 0, 9, 9]) }), 'ola_de_frio'), 'alta');
    assert.equal(sev(ev({}, { diario: f([9, 9, 6, 5, 5]) }), 'ola_de_frio'), null);
});

prueba('null o ausente nunca dispara', () => {
    const nulos = Object.fromEntries(['temperatura', 'sensacion', 'rachasKmh', 'pm10', 'polvo', 'lluviaMm', 'nieveCm',
        'codigoClima', 'cape', 'usAqi'].map((k) => [k, null]));
    assert.deepEqual(ev(nulos, { lluvia24hMm: null, diario: [] }), []);
    assert.deepEqual(ev({}), []);
    assert.deepEqual(evaluarLectura(), []);
    assert.deepEqual(ev({}, { diario: [{ fecha: 'x', tmax: null, tmin: null }, {}, {}, {}, {}] }), []);
});

prueba('descripción con leyenda y valores', () => {
    const [r] = ev({ temperatura: 44 });
    assert.match(r.descripcion, /44 °C/);
    assert.match(r.descripcion, /Generada automáticamente con datos de Open-Meteo/);
    assert.equal(r.valores.temperatura, 44);
});

prueba('haversineKm', () => {
    assert.equal(haversineKm(25.5, -103.4, 25.5, -103.4), 0);
    const d = haversineKm(25.5428, -103.4068, 25.5611, -103.4986);
    assert.ok(d > 9 && d < 11, String(d));
});

const sq = (lluviaMm, anios = 15) => evaluarSequia({ lluviaMm, promedioMm: 100, anios });

prueba('evaluarSequia: niveles y umbrales exactos (razón sobre promedio 100 mm)', () => {
    for (const [mm, esperada] of [[50.1, null], [50, 'media'], [30.1, 'media'], [30, 'alta'], [15.1, 'alta'], [15, 'critica'], [0, 'critica']]) {
        const r = sq(mm);
        assert.equal(r.evaluable, true);
        assert.equal(r.condicion?.severidad ?? null, esperada, `lluvia=${mm}`);
    }
    const { condicion } = sq(20);
    assert.equal(condicion.claveRegla, 'sequia');
    assert.equal(condicion.tipo, 'sequia');
    assert.equal(condicion.valores.razon, 0.2);
});

prueba('evaluarSequia: sin histórico suficiente o con nulos no dispara ni es evaluable', () => {
    assert.deepEqual(sq(0, 9), { evaluable: false, razon: null, condicion: null });
    assert.equal(sq(0, 10).condicion.severidad, 'critica');
    for (const x of [{ lluviaMm: null }, { promedioMm: null }, { promedioMm: 0 }, { anios: null }, { anios: undefined }]) {
        const r = evaluarSequia({ lluviaMm: 0, promedioMm: 100, anios: 15, ...x });
        assert.equal(r.evaluable, false);
        assert.equal(r.condicion, null);
    }
    assert.equal(evaluarSequia().evaluable, false);
});

prueba('promedioHistorico: años completos, ventana de 90 días y cruce de año', () => {
    const docs = [];
    // 3 años completos de 90 días con 1 mm/día (ventana que termina el 15 de febrero, cruza el año)
    for (const y of [2020, 2021, 2022]) {
        for (let i = 0; i < 90; i++) docs.push({ fecha: new Date(Date.UTC(y, 1, 15) - i * 86400000).toISOString().slice(0, 10), lluviaMm: 1 });
    }
    // 2019 incompleto (faltan días) y 2018 con un null: no cuentan
    for (let i = 0; i < 80; i++) docs.push({ fecha: new Date(Date.UTC(2019, 1, 15) - i * 86400000).toISOString().slice(0, 10), lluviaMm: 5 });
    for (let i = 0; i < 90; i++) docs.push({ fecha: new Date(Date.UTC(2018, 1, 15) - i * 86400000).toISOString().slice(0, 10), lluviaMm: i === 3 ? null : 5 });
    const r = promedioHistorico(docs, '2024-02-15');
    assert.equal(r.anios, 3);
    assert.equal(r.promedioMm, 90);
    assert.deepEqual(promedioHistorico([], '2024-02-15'), { promedioMm: null, anios: 0 });
});

prueba('puntoEnMunicipio: polígonos reales, no radio', () => {
    assert.equal(puntoEnMunicipio('Torreón', -103.4068, 25.5428), true);
    assert.equal(puntoEnMunicipio('Torreón', -103.007, 24.803), true); // ~90 km del centro, dentro del polígono
    assert.equal(puntoEnMunicipio('Torreón', -103.85, 25.83), false); // Mapimí
    assert.equal(puntoEnMunicipio('Mapimí', -103.85, 25.83), true);
    assert.equal(puntoEnMunicipio('Inexistente', -103.4, 25.5), null);
});

console.log(`\n${n} pruebas de reglas OK`);
