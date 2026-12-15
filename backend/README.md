# Georriesgo Laguna - Backend

API REST de alertas de clima y desastres naturales de la Comarca Lagunera (Coahuila y Durango).
Stack: Node.js 20+ (probado con 24) · Express 5 · MongoDB · Mongoose 9 · Multer (fotos) (ES Modules).

## Requisitos

- Node.js 20+ y npm (en Rocky 9: `sudo dnf module enable nodejs:22 -y && sudo dnf install -y nodejs npm`)
- MongoDB 8 local en `127.0.0.1:27017`

### Instalar MongoDB en Rocky Linux 9

```bash
sudo tee /etc/yum.repos.d/mongodb-org-8.0.repo <<'EOF'
[mongodb-org-8.0]
name=MongoDB Repository
baseurl=https://repo.mongodb.org/yum/redhat/9/mongodb-org/8.0/x86_64/
gpgcheck=1
enabled=1
gpgkey=https://pgp.mongodb.com/server-8.0.asc
EOF
sudo dnf install -y mongodb-org mongodb-mongosh
sudo systemctl enable --now mongod
mongosh "mongodb://127.0.0.1:27017" --quiet --eval "db.runCommand({ping:1}).ok"   # imprime 1
```

Por defecto `/etc/mongod.conf` escucha solo en 127.0.0.1. En equipos con poca RAM puede limitarse la caché:

```yaml
storage:
  dbPath: /var/lib/mongo
  wiredTiger:
    engineConfig:
      cacheSizeGB: 0.25
```

## Instalación

```bash
cd backend
npm install
cp .env.example .env
```

## Variables de entorno (.env)

| Variable | Default | Descripción |
|---|---|---|
| PORT | 3000 | Puerto |
| HOST | 127.0.0.1 | Interfaz de escucha |
| MONGODB_URI | mongodb://127.0.0.1:27017/georriesgo_laguna | Conexión a MongoDB (obligatoria) |
| CORS_ORIGIN | http://localhost:5173 | Orígenes permitidos, separados por coma |
| NODE_ENV | development | En `production` se desactiva `/api/error-demo` |
| JWT_SECRET | — | Secreto de firma JWT (obligatorio, mínimo 32 caracteres, distinto del ejemplo). Genera uno con `openssl rand -hex 48`. Si falta o es débil el servidor no arranca |
| JWT_EXPIRES_IN | 8h | Vigencia del token |
| BCRYPT_ROUNDS | 10 | Rondas de bcrypt para las contraseñas |
| CLIMA_ACTIVO | true | `false` apaga el programador de clima (los scripts manuales siguen funcionando) |
| CLIMA_CRON | */30 * * * * | Cron (zona America/Monterrey) del ciclo de clima y alertas automáticas |
| CLIMA_TIMEOUT_MS | 10000 | Tiempo máximo por petición a Open-Meteo |
| MODERACION_ALERTAS | true | Interruptor de moderación. `false` (sin importar mayúsculas) publica directo las alertas de usuarios; cualquier otro valor deja la moderación activa. Se lee una sola vez al arrancar: reinicia la API tras cambiarla (`src/config/moderacion.js`) |

## Cómo correr

```bash
npm run dev      # desarrollo (recarga automática)
npm start        # producción
npm run seed     # inserta alertas de ejemplo (aprobadas, pendientes y rechazada); npm run seed -- --reset borra SOLO alertas antes
npm run smoke    # prueba de humo (93 comprobaciones, incluye fotos) contra la API en marcha (crea y elimina un admin temporal @smoke.test); pásale la misma MODERACION_ALERTAS que a la API
npm run test:reglas   # pruebas de las reglas de clima (sin red ni BD)
npm run clima:actualizar   # un ciclo manual de clima y alertas con Open-Meteo (usa internet)
npm run clima:historico    # backfill diario ERA5 a historico_diario (usa internet); ver Historial y sequía
npm run crear-admin   # crea (o promueve) un admin de forma interactiva
npm run crear-demo    # usuarios de prueba admin@demo.local / usuario@demo.local (solo desarrollo; se niega con NODE_ENV=production)
```

## Roles y moderación

- `usuario` (por defecto al registrarse): puede crear alertas (origen `usuario`) y solo ve él (`/mias`) y los admins. Con `MODERACION_ALERTAS=true` (default) quedan `pendiente`; con `false` se publican directo (`aprobada`).
- `admin`: sus alertas se publican directo (`aprobada`, origen `admin`); es el único que puede aprobar, rechazar, resolver, editar y eliminar.
- El público (sin token) solo ve alertas `aprobada`. Una alerta no aprobada responde 404 a quien no sea su creador o un admin.
- El servidor decide `origen`, `aprobacion`, `creadaPor`, `revisadaPor` y `motivoRechazo`; si vienen en el body se ignoran.
- El rol se lee de la BD en cada petición, así que cambios de rol o usuarios borrados aplican de inmediato.

### Crear el primer admin

El registro público nunca crea admins. Desde `backend/`:

```bash
npm run crear-admin
```

Pide nombre, email y contraseña (esta última sin mostrarse; mínimo 8 caracteres con letra y número). Si el email ya existe, pregunta si promoverlo a admin.

## Endpoints

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | /api/health | público | Estado del servicio, de Mongo y del clima (`clima: { activo, ultimaEjecucion, ok }`) |
| POST | /api/auth/registro | público | `{ nombre, email, password }` → 201 `{ data: { usuario }, token }` (409 si el email existe) |
| POST | /api/auth/login | público | `{ email, password }` → `{ data: { usuario }, token }` (401 "Credenciales inválidas") |
| GET | /api/auth/me | token | Usuario actual |
| GET | /api/alertas/catalogos | público | Tipos, severidades, estatus, municipios por estado, `centros` (lat, lng, radioKm) y `monitoreados` |
| GET | /api/alertas/resumen | público | Alertas aprobadas y activas: `{ total, porSeveridad, porTipo, porMunicipio }` |
| GET | /api/clima/actual | público | Última lectura por municipio monitoreado con `edadMinutos`, `alertasActivas` y `atribucion` |
| GET | /api/clima/historial | público | `?municipio=` (requerido, monitoreado), `desde` y `hasta` (YYYY-MM-DD; por defecto últimos 30 días; máx. 3660 días, 400 si excede o son inválidas) → `{ data: [{ fecha, tmax, tmin, lluviaMm, rachaMaxKmh, pm10Max, usAqiMax }] }` ascendente; sin dato = `null` |
| POST | /api/clima/actualizar | admin | Ejecuta un ciclo de clima ahora y devuelve el resumen |
| POST | /api/clima/simular | admin | Simula valores para un municipio monitoreado (ver Clima) |
| GET | /api/alertas | público | Solo alertas aprobadas, con filtros y paginación → `{ data, total, page, limit }` |
| GET | /api/alertas/mias | token | Alertas propias de cualquier aprobación (admite `?aprobacion=`) |
| GET | /api/alertas/pendientes | admin | Pendientes, más antiguas primero, con `creadaPor` (nombre y email) |
| GET | /api/alertas/:id | opcional | Detalle (404 si no existe, id inválido o no aprobada y ajena) |
| POST | /api/alertas | token | Crea (201 `{ data }`); usuario → pendiente (aprobada si `MODERACION_ALERTAS=false`), admin → aprobada |
| PUT | /api/alertas/:id | admin | Actualiza (se envían todos los campos obligatorios) |
| DELETE | /api/alertas/:id | admin | Elimina → `{ ok: true, mensaje: 'Alerta eliminada' }` |
| PATCH | /api/alertas/:id/aprobar | admin | Pendiente → aprobada (409 si ya fue revisada) |
| PATCH | /api/alertas/:id/rechazar | admin | `{ motivo }` (3-300 caracteres) → rechazada (409 si ya fue revisada) |
| PATCH | /api/alertas/:id/resolver | admin | `estatus: 'resuelta'` y `fechaFin` = ahora si no la tenía |
| POST | /api/alertas/:id/fotos | token (creador o admin) | **Opcional.** `multipart/form-data`, campo `fotos` (hasta 3 en total por alerta; JPG, PNG o WebP; máx. 3 MB c/u) → 201 `{ data }` con `fotos: [nombreArchivo]`. Se valida el tipo real por firma del archivo |
| DELETE | /api/alertas/:id/fotos/:archivo | token (creador o admin) | Quita una foto y borra el archivo |
| GET | /api/uploads/:archivo | público | Sirve la imagen (bajo `/api` para que el proxy de Nginx la cubra) |

Las fotos se guardan en `backend/uploads/` (fuera de Git; respáldala junto con la BD). Detrás de Nginx hace falta `client_max_body_size 12m;` (3 fotos de 3 MB más el multipart); ver `deploy/nginx-georriesgo.conf`. Al eliminar una alerta se borran sus archivos. Las URLs son nombres aleatorios (UUID) pero públicas: no subas datos sensibles. Crear una alerta sigue siendo JSON; las fotos se suben después con el id devuelto.

Sin token o con token inválido/expirado → 401; rol insuficiente → 403 `{ error: 'No tienes permiso para esta acción' }`.

### Ejemplos curl

```bash
# Registro y login (guarda el token)
curl -X POST localhost:3000/api/auth/registro -H 'Content-Type: application/json' \
  -d '{"nombre":"Ana","email":"ana@example.com","password":"Clave1234"}'
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"ana@example.com","password":"Clave1234"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

curl localhost:3000/api/auth/me -H "Authorization: Bearer $TOKEN"

# Crear alerta (queda pendiente si eres usuario)
curl -X POST localhost:3000/api/alertas -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"titulo":"Tolvanera","tipo":"tolvanera","severidad":"media","municipio":"Torreón","ubicacion":{"type":"Point","coordinates":[-103.4,25.54]}}'

# Mis alertas
curl localhost:3000/api/alertas/mias -H "Authorization: Bearer $TOKEN"

# Moderación (con el token de un admin)
curl localhost:3000/api/alertas/pendientes -H "Authorization: Bearer $ADMIN_TOKEN"
curl -X PATCH localhost:3000/api/alertas/<id>/aprobar -H "Authorization: Bearer $ADMIN_TOKEN"
curl -X PATCH localhost:3000/api/alertas/<id>/rechazar -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' -d '{"motivo":"Reporte duplicado"}'
curl -X PATCH localhost:3000/api/alertas/<id>/resolver -H "Authorization: Bearer $ADMIN_TOKEN"
```

### Filtros de GET /api/alertas (opcionales y combinables)

`estado`, `municipio`, `tipo`, `severidad`, `estatus`, `desde` y `hasta` (ISO, sobre `fechaInicio`),
`q` (búsqueda por título), `page` (default 1) y `limit` (default 50, máx 200).
Un valor fuera de catálogo responde 400 listando los permitidos. Orden: `fechaInicio` descendente.

```bash
curl http://127.0.0.1:3000/api/health
curl http://127.0.0.1:3000/api/alertas/catalogos
curl "http://127.0.0.1:3000/api/alertas?municipio=Torre%C3%B3n&tipo=tolvanera"
curl "http://127.0.0.1:3000/api/alertas?estado=Durango&severidad=alta&estatus=activa&limit=10"
curl "http://127.0.0.1:3000/api/alertas?desde=2026-01-01&hasta=2026-12-31&q=calor"
curl http://127.0.0.1:3000/api/alertas/<id>

curl -X POST http://127.0.0.1:3000/api/alertas -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{
  "titulo": "Granizo en Torreón",
  "descripcion": "Caída de granizo en el norte de la ciudad",
  "tipo": "granizo",
  "severidad": "media",
  "municipio": "Torreón",
  "colonia": "Centro",
  "ubicacion": { "type": "Point", "coordinates": [-103.41, 25.54] },
  "fechaInicio": "2026-06-01T18:00:00Z"
}'

curl -X PUT http://127.0.0.1:3000/api/alertas/<id> -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{
  "titulo": "Granizo en Torreón", "tipo": "granizo", "severidad": "alta", "municipio": "Torreón",
  "ubicacion": { "type": "Point", "coordinates": [-103.41, 25.54] }, "estatus": "resuelta"
}'

curl -X DELETE http://127.0.0.1:3000/api/alertas/<id> -H "Authorization: Bearer $ADMIN_TOKEN"
```

### Campos de una alerta

- Aceptados en POST/PUT (lista blanca): `titulo`, `descripcion`, `tipo`, `severidad`, `municipio`, `colonia`, `ubicacion`, `fechaInicio`, `fechaFin`, `estatus`.
- `ubicacion` es GeoJSON `{ type: 'Point', coordinates: [lng, lat] }` dentro de lat 24.0–26.9, lng -104.7 a -101.8.
- `estado` se calcula en el servidor a partir del municipio. `origen`, `aprobacion` y `motivoRechazo` no se aceptan por ahora (fase de autenticación).
- Los catálogos viven en `src/config/catalogos.js`.

Errores de validación: `400 { error, detalles: [{ campo, mensaje }] }`.

## Clima y alertas automáticas

Un programador (`node-cron`, `CLIMA_CRON`) consulta [Open-Meteo](https://open-meteo.com/) para Torreón, Gómez Palacio, Lerdo y Matamoros, guarda las lecturas horarias en la colección `lecturas` (upsert por municipio y hora UTC) y crea, actualiza o resuelve alertas automáticas (`origen: 'automatica'`, `fuente: 'open-meteo'`). Hay una sola alerta activa por municipio y regla (índice único parcial). Una alerta se resuelve tras 3 ciclos seguidos sin cumplirse su regla. Al arrancar, si no hay lecturas actualizadas en los últimos 45 minutos, se hace un ciclo a los 10 segundos.

**Fuentes:** forecast (clima horario y diario), air-quality (calidad del aire) y archive (historial, Parte B). Los centros de los municipios en `src/config/catalogos.js` son aproximados y solo sirven para centrar el mapa.

**Límites:**
- No hay datos de rayos ni de granizo para México. La tormenta se detecta por código WMO 95/97 (96 y 99 casi nunca los reportan los modelos globales) y el granizo es una **estimación** (tormenta + CAPE), no una detección.
- La calidad del aire tiene resolución global de ~45 km: las ciudades cercanas dan valores casi iguales.
- Un punto de alerta manual debe quedar dentro del polígono del municipio elegido (`data/geo/municipios.geojson`, INEGI 2025). `centros` y `radioKm` del catálogo son solo de referencia para centrar el mapa.
- Una alerta simulada ocupa el lugar de la automática real de la misma regla mientras siga activa (el índice único impide tener ambas).

**Umbrales** (editables en `src/config/umbrales.js`):

| Regla (tipo) | Media | Alta | Crítica |
|---|---|---|---|
| calor_extremo: temperatura °C | ≥ 40 | ≥ 43 | ≥ 45 |
| ola_de_calor: tmax en 3 días seguidos que incluyan hoy | ≥ 40 | todos ≥ 43 | — |
| frio_extremo: sensación °C | ≤ 3 | ≤ 0 | ≤ -5 |
| helada: temperatura °C | ≤ 0 | ≤ -3 | — |
| ola_de_frio (tipo frio_extremo): tmin en 3 días seguidos que incluyan hoy | ≤ 5 | todos ≤ 2 | — |
| tolvanera: rachas km/h (y PM10 ≥ 100 o polvo ≥ 50 µg/m³) | ≥ 50 | ≥ 65 | ≥ 80 |
| viento_fuerte: rachas km/h | ≥ 60 | ≥ 75 | ≥ 90 |
| tormenta_electrica: código WMO | 95 | 97 | 96 o 99 |
| granizo (estimado): código 95-99 y CAPE J/kg | ≥ 2000 | ≥ 3000 | — |
| lluvia_intensa: mm por hora | ≥ 10 | ≥ 20 | ≥ 40 |
| inundacion: lluvia en 24 h, mm | — | ≥ 50 | ≥ 80 |
| nieve: cm | > 0 | ≥ 2 | — |
| calidad_aire: US AQI | ≥ 101 | ≥ 151 | ≥ 201 |

Un dato ausente o null nunca dispara una regla.

**Simular** (admin, sin llamar a Open-Meteo; la alerta queda con `simulada: true` y título `[SIMULACIÓN] ...`; las simuladas nunca se resuelven solas, usa `PATCH /api/alertas/:id/resolver` o `DELETE`):

```bash
curl -X POST http://127.0.0.1:3000/api/clima/simular -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{ "municipio": "Torreón", "valores": { "temperatura": 44 } }'
```

Valores opcionales: temperatura, sensacion, rachasKmh, pm10, polvo, lluviaMm, lluvia24hMm, nieveCm, codigoClima, cape, usAqi. Filtros útiles: `GET /api/alertas?origen=automatica&simulada=false`.

### Historial y sequía

**Backfill:** `npm run clima:historico -- --desde=2005-01-01 --hasta=YYYY-MM-DD` descarga de la Archive API (`models=era5`) tmax, tmin y lluvia diarios de cada municipio monitoreado y los guarda en `historico_diario` (`bulkWrite` con upsert en bloques de 1000, 2 s entre municipios; idempotente). Por defecto va de 2005-01-01 a hoy menos 7 días (ERA5 tiene ~5 días de retraso). Hazlo una vez antes de depender de la sequía.

**Historial:** `GET /api/clima/historial` combina `historico_diario` (cuando existe ese día) con la agregación diaria de `lecturas` (día en zona America/Monterrey) para los días sin histórico. `rachaMaxKmh`, `pm10Max` y `usAqiMax` salen solo de `lecturas`. En los días que solo vienen de lecturas, `tmax`/`tmin`/`lluviaMm` se calculan con las horas guardadas, así que pueden ser parciales.

**Sequía (`sequia`):** un cron diario a las 06:00 (America/Monterrey, respeta `CLIMA_ACTIVO`) compara la lluvia de los últimos 90 días completos (pronóstico de Open-Meteo con `past_days=90`) contra el promedio histórico de esa misma ventana calendario en los años completos de `historico_diario`. Razón ≤ 0.5 media, ≤ 0.3 alta, ≤ 0.15 crítica (`SEQUIA` en `src/config/umbrales.js`). Solo evalúa con al menos 10 años completos; sin histórico suficiente o sin dato no crea ni resuelve nada. La alerta se resuelve tras 3 evaluaciones diarias seguidas sin cumplirse. Una falla de red solo se registra en el log.

**Limitación:** se compara lluvia reciente del *pronóstico/análisis* de Open-Meteo contra el promedio de **ERA5**: son productos distintos y pueden tener sesgos entre sí, por lo que la razón es un indicador aproximado, no una medición oficial de sequía.

**Atribución obligatoria:** Datos meteorológicos: Open-Meteo.com. Calidad del aire: Copernicus Atmosphere Monitoring Service (CAMS) vía Open-Meteo.
