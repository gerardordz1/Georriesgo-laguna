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

## Cómo correr

```bash
npm run dev      # desarrollo (recarga automática)
npm start        # producción
npm run seed     # inserta 12 alertas de ejemplo (usa -- --reset para borrar antes: npm run seed -- --reset)
npm run smoke    # prueba de humo contra la API en marcha
```

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | /api/health | Estado del servicio y de Mongo |
| GET | /api/alertas/catalogos | Tipos, severidades, estatus y municipios por estado |
| GET | /api/alertas | Lista con filtros y paginación → `{ data, total, page, limit }` |
| GET | /api/alertas/:id | Detalle (404 si no existe o id inválido) |
| POST | /api/alertas | Crea (201 `{ data }`) |
| PUT | /api/alertas/:id | Actualiza (se envían todos los campos obligatorios) |
| DELETE | /api/alertas/:id | Elimina → `{ ok: true, mensaje: 'Alerta eliminada' }` |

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

curl -X POST http://127.0.0.1:3000/api/alertas -H "Content-Type: application/json" -d '{
  "titulo": "Granizo en Torreón",
  "descripcion": "Caída de granizo en el norte de la ciudad",
  "tipo": "granizo",
  "severidad": "media",
  "municipio": "Torreón",
  "colonia": "Centro",
  "ubicacion": { "type": "Point", "coordinates": [-103.41, 25.54] },
  "fechaInicio": "2026-06-01T18:00:00Z"
}'

curl -X PUT http://127.0.0.1:3000/api/alertas/<id> -H "Content-Type: application/json" -d '{
  "titulo": "Granizo en Torreón", "tipo": "granizo", "severidad": "alta", "municipio": "Torreón",
  "ubicacion": { "type": "Point", "coordinates": [-103.41, 25.54] }, "estatus": "resuelta"
}'

curl -X DELETE http://127.0.0.1:3000/api/alertas/<id>
```

### Campos de una alerta

- Aceptados en POST/PUT (lista blanca): `titulo`, `descripcion`, `tipo`, `severidad`, `municipio`, `colonia`, `ubicacion`, `fechaInicio`, `fechaFin`, `estatus`.
- `ubicacion` es GeoJSON `{ type: 'Point', coordinates: [lng, lat] }` dentro de lat 24.6–26.4, lng -104.5 a -102.5.
- `estado` se calcula en el servidor a partir del municipio. `origen`, `aprobacion` y `motivoRechazo` no se aceptan por ahora (fase de autenticación).
- Los catálogos viven en `src/config/catalogos.js`.

Errores de validación: `400 { error, detalles: [{ campo, mensaje }] }`.
