# Georriesgo Laguna

Alertas ambientales de la Comarca Lagunera (Coahuila y Durango).

> README en construcción: las secciones de instalación, variables de entorno, scripts y despliegue se completarán en la fase de entrega. La documentación de la API está en [backend/README.md](backend/README.md).

## Datos geográficos

[data/geo/municipios.geojson](data/geo/municipios.geojson) contiene los límites de los 11 municipios monitoreados. El frontend lo usa para detectar el municipio a partir de un clic en el mapa (punto en polígono).

- **Fuente:** INEGI, Marco Geoestadístico 2025, vía [MacWilliXD/INEGI-geojson](https://github.com/MacWilliXD/INEGI-geojson) (carpeta `geojson_descargas`, archivos `AGEM_05` y `AGEM_10`).
- **Procesamiento:** se conservan solo los 11 municipios del catálogo, con coordenadas redondeadas a 4 decimales (~11 m). El archivo pesa unos 270 KB.
- **Propiedades de cada feature:** `nombre` (idéntico al catálogo de `backend/src/config/catalogos.js`), `estado` y `cvegeo` (clave INEGI).
- **Mapeo de nombres:** se hace por clave INEGI, no por nombre, porque el INEGI usa nombres distintos en algunos casos. Está en [data/geo/generar-municipios.mjs](data/geo/generar-municipios.mjs).
- **Regenerar:** `node data/geo/generar-municipios.mjs AGEM_05.geojson AGEM_10.geojson`.

| Municipio | Estado | Clave INEGI |
|---|---|---|
| Torreón | Coahuila | 05035 |
| Matamoros | Coahuila | 05017 |
| San Pedro de las Colonias | Coahuila | 05033 |
| Francisco I. Madero | Coahuila | 05009 |
| Viesca | Coahuila | 05036 |
| Gómez Palacio | Durango | 10007 |
| Lerdo | Durango | 10012 |
| Mapimí | Durango | 10013 |
| Tlahualilo | Durango | 10036 |
| Cuencamé | Durango | 10004 |
| San Pedro del Gallo | Durango | 10030 |

El backend usa este mismo archivo para validar que el punto de una alerta caiga dentro del municipio elegido (`puntoEnMunicipio` en `backend/src/utils/geo.js`), por lo que frontend y backend coinciden.

## Atribución de datos

- Clima y calidad del aire: [Open-Meteo](https://open-meteo.com/) (datos históricos ERA5 del ECMWF/Copernicus).
- Límites municipales: INEGI.
