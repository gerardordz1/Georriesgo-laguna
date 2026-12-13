# Georriesgo Laguna - Backend

API REST de alertas de clima y desastres naturales de la Comarca Lagunera (Coahuila y Durango).
Stack: Node.js 22 · Express 5 · MongoDB · Mongoose 9 (ES Modules).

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
| MODERACION_ALERTAS | true | Interruptor de moderación. `false` (sin importar mayúsculas) publica directo las alertas de usuarios; cualquier otro valor deja la moderación activa. Se lee una sola vez al arrancar: reinicia la API tras cambiarla (`src/config/moderacion.js`) |

## Cómo correr

```bash
npm run dev      # desarrollo (recarga automática)
npm start        # producción
npm run seed     # inserta alertas de ejemplo (aprobadas, pendientes y rechazada); npm run seed -- --reset borra SOLO alertas antes
npm run smoke    # prueba de humo contra la API en marcha (crea y elimina un admin temporal @smoke.test); pásale la misma MODERACION_ALERTAS que a la API
npm run crear-admin   # crea (o promueve) un admin de forma interactiva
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
| GET | /api/health | público | Estado del servicio y de Mongo |
| POST | /api/auth/registro | público | `{ nombre, email, password }` → 201 `{ data: { usuario }, token }` (409 si el email existe) |
| POST | /api/auth/login | público | `{ email, password }` → `{ data: { usuario }, token }` (401 "Credenciales inválidas") |
| GET | /api/auth/me | token | Usuario actual |
| GET | /api/alertas/catalogos | público | Tipos, severidades, estatus y municipios por estado |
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
- `ubicacion` es GeoJSON `{ type: 'Point', coordinates: [lng, lat] }` dentro de lat 24.6–26.4, lng -104.5 a -102.5.
- `estado` se calcula en el servidor a partir del municipio. `origen`, `aprobacion` y `motivoRechazo` no se aceptan por ahora (fase de autenticación).
- Los catálogos viven en `src/config/catalogos.js`.

Errores de validación: `400 { error, detalles: [{ campo, mensaje }] }`.
