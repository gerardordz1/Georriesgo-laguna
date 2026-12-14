# Georriesgo Laguna

Alertas ambientales de la Comarca Lagunera (Coahuila y Durango).

> Documentación de la API: [backend/README.md](backend/README.md). Las secciones de instalación y despliegue están abajo.

## Instalación local

Requisitos: Node 20+ (se probó con 24), MongoDB 8 local en `127.0.0.1:27017`.

```bash
# API
cd backend && npm install && cp .env.example .env   # edita JWT_SECRET (mínimo 32 caracteres)
npm run crear-admin     # crea el primer administrador
npm run dev             # http://127.0.0.1:3000

# Frontend (otra terminal)
cd frontend && npm install && cp .env.example .env
npm run dev             # http://127.0.0.1:5173 (Vite hace proxy de /api a la API)
```

Scripts del frontend: `dev`, `build`, `preview`, `lint` y `test:geo` (compara el punto en polígono del frontend contra el del backend).
Variables del frontend: `VITE_API_URL` (por defecto `/api`) y `VITE_STADIA_KEY` (opcional: Stadia autoriza por dominio; sin clave y en `localhost` el mapa cae a OpenStreetMap). Variables del backend: ver [backend/README.md](backend/README.md).

## Despliegue en OCI (Rocky Linux 9)

Arquitectura: **Nginx** (puerto 80) sirve `frontend/dist` y hace proxy de `/api` a **Node** en `127.0.0.1:3000`, que corre con **PM2** en una sola instancia (el cron de clima corre dentro del proceso). MongoDB es local. Solo se exponen los puertos 22, 80 y 53 (DNS); nunca el 3000 ni el 27017.

1. `.env` de producción solo en el servidor (no está en Git): `NODE_ENV=production`, `JWT_SECRET` nuevo (`openssl rand -hex 32`), `HOST=127.0.0.1`, `MODERACION_ALERTAS` según se quiera.
2. Nginx: [deploy/nginx-georriesgo.conf](deploy/nginx-georriesgo.conf) va en `/etc/nginx/conf.d/georriesgo.conf`. Incluye el fallback de la SPA y `client_max_body_size 12m` (subida de 3 fotos de 3 MB). El build se copia a `/usr/share/nginx/html/georriesgo` porque con SELinux Enforcing Nginx no puede leer `/home/rocky`; además `sudo setsebool -P httpd_can_network_connect 1`.
3. Firewall: `sudo firewall-cmd --permanent --add-service=http --add-service=dns && sudo firewall-cmd --reload`, y puertos 80 y 53 (TCP/UDP) en la Security List de OCI.
4. PM2: `pm2 start src/server.js --name georriesgo-api`, `pm2 save` y `pm2 startup` (ejecutar el comando `sudo env PATH=...` que imprime).
5. **Redeploy:** `bash deploy/redeploy.sh` (git pull, dependencias, build, PM2 y recarga de Nginx).

**DNS:** el subdominio `23130551.fs1.jcarlos19.com` está delegado a esta instancia, que corre BIND (`named`) como servidor autoritativo solo de esa zona (`/var/named/23130551.fs1.jcarlos19.com.hosts`, registro A hacia la IP pública). `named.conf` usa `recursion no` y `allow-query { any; }` para no ser un resolvedor abierto. Para que el nombre resuelva desde internet hace falta el puerto 53 abierto en firewalld y en OCI; Nginx en el 80 solo sirve la web.

**Verificación:** `curl http://<dominio-o-IP>/api/health`, `pm2 status` y abrir `/` y `/mapa` (el fallback de la SPA debe responder 200 al refrescar).

**Plan B** si el 80 no abre: `ssh -L 8080:127.0.0.1:80 rocky@<IP>` y abrir `http://localhost:8080`.

Usuarios de demostración: se entregan por canal privado; nunca contraseñas en el repositorio.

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

- Clima y calidad del aire: [Open-Meteo](https://open-meteo.com/) y CAMS (Copernicus Atmosphere Monitoring Service); datos históricos ERA5 del ECMWF/Copernicus.
- Límites municipales: INEGI.
- Mapa base: © Stadia Maps © OpenMapTiles © OpenStreetMap.
