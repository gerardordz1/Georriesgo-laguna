# Georriesgo Laguna

Alertas ambientales de la Comarca Lagunera (Coahuila y Durango).

> Documentación de la API: [backend/README.md](backend/README.md). Las secciones de instalación y despliegue están abajo.

## Equipo

| Integrante | Responsabilidad |
|---|---|
| Gerardo Arreola | Backend: API REST, MongoDB, autenticación, moderación, clima automático y despliegue en OCI |
| Fernanda Nuncio | Frontend: diseño e interfaz en React |

Proyecto final de Desarrollo Web FullStack, tema #20 "Alertas ambientales Laguna" (entidad principal: Alerta).

## Instalación local

Requisitos: Node 20+ (se probó con 24), MongoDB 8 local en `127.0.0.1:27017`.

```bash
# API
cd backend && npm install && cp .env.example .env   # edita JWT_SECRET (mínimo 32 caracteres)
npm run crear-demo      # usuarios de prueba (ver abajo)
npm run seed            # alertas de ejemplo de la Laguna
npm run dev             # http://127.0.0.1:3000

# Frontend (otra terminal)
cd frontend && npm install && cp .env.example .env
npm run dev             # http://127.0.0.1:5173 (Vite hace proxy de /api a la API)
```

**Windows:** `powershell -ExecutionPolicy Bypass -File .\setup-windows.ps1` instala Git, Node y MongoDB con winget (si faltan), crea los `.env` (con un `JWT_SECRET` aleatorio), instala las dependencias de backend y frontend y, si lo aceptas, crea los usuarios de prueba y las alertas de ejemplo.

Scripts del frontend: `dev`, `build`, `preview`, `lint` y `test:geo` (compara el punto en polígono del frontend contra el del backend).
Variables del frontend: `VITE_API_URL` (por defecto `/api`) y `VITE_STADIA_KEY` (opcional: Stadia autoriza por dominio; sin clave y en `localhost` el mapa cae a OpenStreetMap). Variables del backend: ver [backend/README.md](backend/README.md).

## Usuarios de prueba

`npm run crear-demo` (en `backend/`) crea dos cuentas de **demostración** con contraseña pública. Solo para desarrollo y pruebas; el script se niega a correr con `NODE_ENV=production` (salvo `--forzar`, y entonces bórralas después de la demo).

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@demo.local | Admin2026 |
| Usuario | usuario@demo.local | Usuario2026 |

Un administrador real se crea con `npm run crear-admin` (interactivo). El registro público nunca crea administradores.

## Endpoints (resumen)

Base: `/api`. Respuestas `{ data }`; errores `{ error, detalles }`. Autenticación: `Authorization: Bearer <token>`. Tabla completa, filtros y ejemplos en [backend/README.md](backend/README.md).

| Método | Ruta | Acceso |
|---|---|---|
| GET | /health | público |
| POST | /auth/registro, /auth/login | público |
| GET | /auth/me | token |
| GET | /alertas (filtros `municipio`, `estado`, `tipo`, `severidad`, `estatus`, `desde`, `hasta`, `q`, paginación) | público (solo aprobadas) |
| GET | /alertas/catalogos, /alertas/resumen | público |
| GET | /alertas/:id | público (las no aprobadas, solo su creador o admin) |
| GET | /alertas/mias | token |
| POST | /alertas | token |
| POST, DELETE | /alertas/:id/fotos, /alertas/:id/fotos/:archivo | creador o admin |
| PUT, DELETE | /alertas/:id | **admin** |
| GET | /alertas/pendientes | admin |
| PATCH | /alertas/:id/aprobar, /rechazar, /resolver | admin |
| GET | /clima/actual, /clima/historial | público |
| POST | /clima/actualizar, /clima/simular | admin |

Un reporte ciudadano es una alerta con `origen: "usuario"`. Queda `pendiente` solo si `MODERACION_ALERTAS=true`; con `false` se publica directo.

## Despliegue en OCI (Rocky Linux 9)

Arquitectura: **Nginx** (puerto 80) sirve `frontend/dist` y hace proxy de `/api` a **Node** en `127.0.0.1:3000`, que corre con **PM2** en una sola instancia (el cron de clima corre dentro del proceso). MongoDB es local. Solo se exponen los puertos 22, 80 y 53 (DNS); nunca el 3000 ni el 27017.

1. `.env` de producción solo en el servidor (no está en Git): `NODE_ENV=production`, `JWT_SECRET` nuevo (`openssl rand -hex 32`), `HOST=127.0.0.1`, `MODERACION_ALERTAS` según se quiera.
2. Nginx: [deploy/nginx-georriesgo.conf](deploy/nginx-georriesgo.conf) va en `/etc/nginx/conf.d/georriesgo.conf`. Incluye el fallback de la SPA y `client_max_body_size 12m` (subida de 3 fotos de 3 MB). El build se copia a `/usr/share/nginx/html/georriesgo` porque con SELinux Enforcing Nginx no puede leer `/home/rocky`; además `sudo setsebool -P httpd_can_network_connect 1`.
3. Firewall: `sudo firewall-cmd --permanent --add-service=http --add-service=dns && sudo firewall-cmd --reload`, y puertos 80 y 53 (TCP/UDP) en la Security List de OCI.
4. PM2: `pm2 start src/server.js --name georriesgo-api`, `pm2 save` y `pm2 startup` (ejecutar el comando `sudo env PATH=...` que imprime).
5. **Arranque tras reinicio (SELinux):** `pm2 startup` solo no basta en Rocky con SELinux Enforcing, porque systemd no puede ejecutar ni leer archivos de `/home`. Se necesitó (una vez): `sudo semanage fcontext -a -t bin_t '/home/rocky/\.nvm/versions/node/v24\.14\.0/(bin|lib/node_modules/pm2/bin)(/.*)?'` y `sudo restorecon -R /home/rocky/.nvm/versions/node/v24.14.0`; un drop-in `/etc/systemd/system/pm2-rocky.service.d/override.conf` con `[Service]` y `PIDFile=` (vacío); y `sudo systemctl enable nginx mongod named pm2-rocky`. Si cambias de versión de Node, repite el `semanage` con la ruta nueva.
6. **Cambiar variables (`.env`):** se edita el archivo en el servidor (por SSH o VS Code Remote: `nano backend/.env`; Webmin no interviene) y se aplica con `pm2 restart georriesgo-api --update-env`. Las variables `VITE_*` del frontend se incrustan al compilar: tras cambiarlas hay que repetir el build (`bash deploy/redeploy.sh`).
7. **Redeploy:** `bash deploy/redeploy.sh` (git pull, dependencias, build, PM2 y recarga de Nginx).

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
