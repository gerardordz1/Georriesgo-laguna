import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { municipioEnPunto, puntoEnMunicipio } from '../src/utils/geo.js';

const geo = JSON.parse(readFileSync(new URL('../../data/geo/municipios.geojson', import.meta.url), 'utf8'));
// Se importa el util del backend para comparar contra la misma lógica
const { puntoEnMunicipio: backend } = await import('../../backend/src/utils/geo.js');

let ok = 0;
const prueba = (nombre, fn) => { fn(); ok++; console.log('OK  ', nombre); };

prueba('Centro de Torreón', () => assert.equal(municipioEnPunto(geo, 25.5428, -103.4068)?.nombre, 'Torreón'));
prueba('Centro de Gómez Palacio (Durango)', () => {
  const m = municipioEnPunto(geo, 25.5611, -103.4986);
  assert.equal(m?.nombre, 'Gómez Palacio');
  assert.equal(m?.estado, 'Durango');
});
prueba('Punto fuera de todos los polígonos', () => assert.equal(municipioEnPunto(geo, 19.43, -99.13), null));
prueba('Orden lat/lng invertido no coincide', () => assert.equal(municipioEnPunto(geo, -103.4068, 25.5428), null));
prueba('NaN devuelve null', () => assert.equal(municipioEnPunto(geo, NaN, -103), null));
prueba('puntoEnMunicipio con nombre inexistente', () => assert.equal(puntoEnMunicipio(geo, 'Nada', 25.5, -103.4), null));

// Cuadrícula: el frontend y el backend deben coincidir en cada punto y municipio
prueba('Coincide con el backend en una cuadrícula', () => {
  let n = 0;
  for (let lat = 24.0; lat <= 26.9; lat += 0.1) {
    for (let lng = -104.7; lng <= -101.8; lng += 0.1) {
      for (const f of geo.features) {
        const nombre = f.properties.nombre;
        assert.equal(puntoEnMunicipio(geo, nombre, lat, lng), backend(nombre, lng, lat), `${nombre} ${lat},${lng}`);
        n++;
      }
    }
  }
  console.log(`      ${n} comparaciones`);
});

console.log(`\n${ok} pruebas OK`);
