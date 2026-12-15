# CONTEXTO DEL PROYECTO: Georriesgo Laguna

Lee este archivo completo al empezar un chat nuevo. Es la memoria del proyecto: qué existe, qué falta y cómo trabajar.

## 1. Qué es
Proyecto final de la materia (MERN, tema asignado #20 "Alertas ambientales Laguna", entidad principal: Alerta). App web móvil primero (se presenta en laptop) con mapa de alertas de clima y desastres naturales de la Comarca Lagunera (Coahuila y Durango, México). Alertas manuales de usuarios y alertas automáticas con datos de Open-Meteo.

Requisitos de la entrega (del profesor):
- MERN con API CRUD en MongoDB local (127.0.0.1:27017) + Mongoose, SPA en React + Vite + React Router, auth JWT con bcrypt y roles usuario/admin.
- Despliegue en instancia OCI (Rocky Linux) con Mongo en el mismo servidor, PM2 para la API y Nginx sirviendo `frontend/dist` y haciendo proxy de `/api` a Node. Demo por IP pública o dominio, máximo 5 minutos. Puertos 22 y 80 en la security list.
- Estructura: `backend/` (src con app, server, routes, controllers, models, middleware; `.env.example`; package.json), `frontend/` (src con components, pages, services/api.js; `.env.example`; package.json) y README.md en la raíz.
- PROHIBIDO en la entrega: subir `.env` con secretos, subir `node_modules`, entregar solo frontend o solo backend, usar un tema distinto al asignado sin avisar al profesor.
- Requisitos del backend (Mini A): CRUD completo, persistencia en Mongo local, `.env.example`, validaciones (obligatorios + enums), al menos 2 filtros por query string, middleware (JSON, logger, 404, manejador de errores) y GET /api/health. TODO CUMPLIDO Y VERIFICADO.
- Requisitos del frontend: cumplidos (ver sección 7).

## 2. Entorno
- VS Code Remote-SSH a una instancia OCI: Rocky Linux 9.8, x86_64, usuario `rocky`, ~764 MiB de RAM + swap de 6 GB (/.swapfile 4G de la imagen y /swapfile 2G). Con tan poca RAM, `vite build` y `npm install` pueden ser lentos o morir: vigilar la memoria.
- Node v24.14.0, npm 11.9.0, MongoDB 8.0 como servicio `mongod` (solo 127.0.0.1), mongosh 2.14.2. Verificar si se limitó la caché de WiredTiger en /etc/mongod.conf (cacheSizeGB 0.25).
- Repo git en `/home/rocky/georriesgo-laguna` (rama main, remoto GitHub "Georriesgo-Laguna"). `/home/rocky/backend_ejemplo` es la copia intacta del backend de clase: NO tocar. .gitignore de la raíz: node_modules/, .env, .env.*, !.env.example, dist/, .DS_Store, *.log, backend_ejemplo/.
- Ahora el puerto 3000 lo ocupa la API de producción bajo PM2 (`georriesgo-api`); para desarrollar, `pm2 stop georriesgo-api` o usar otro puerto. Antes el usuario corría `node --watch src/server.js` ahí. Para el smoke test usar otro puerto: `PORT=3010 CLIMA_ACTIVO=false node src/server.js` y `PORT=3010 npm run smoke`.
- Este entorno de Copilot bloquea `pkill` y `kill` sin PID numérico: arrancar la API con la herramienta de terminal en segundo plano y detenerla con "Stop Terminal Session".
- DNS: hay un registro hecho en Webmin con el profesor; falta revisarlo en el despliegue (no asumir nada de él todavía).

## 3. Reglas de trabajo con el asistente
- Idioma: español. Código ESM (`import/export`), respuestas JSON `{ data: ... }`, errores `{ error, detalles: [{campo, mensaje}] }`, mensajes en español.
- Git: al inicio no se hacía `git add/commit/push`; ahora el usuario lo pide explícitamente en cada fase (trabajo en la rama `frontend`) y los commits NO llevan co-autor (ni Copilot ni nadie). Sin esa petición, no commitear.
- NO leer, mostrar ni modificar `backend/.env` (ni futuros `.env`). Para comprobar una variable: `grep -c '^NOMBRE=' .env`.
- No instalar dependencias nuevas sin preguntar. No usar sudo ni tocar firewall/SELinux sin mostrar el comando y esperar confirmación.
- Ahorrar tokens: escribir archivos directo a disco, no pegarlos completos en el chat, respuestas cortas; verificar con comandos reales y entregar checklist ✅/❌ con evidencia.
- Los smoke tests limpian sus datos de prueba y no llaman a internet.
- Preferencia de modelo: Claude Sonnet para tareas grandes; Haiku 4.5 para ajustes pequeños.

## 4. Estado del backend (carpeta `backend/`)
Fase 1 (CRUD de alertas) ✅, fase 2 (auth y moderación) ✅, interruptor de moderación ✅, fase 3 parte A (clima en tiempo real) ✅ (hecha, pendiente de commit si el usuario aún no lo hizo). Fase 3 parte B hecha (sección 6).

Scripts npm: dev, start, seed (`-- --reset` borra solo alertas), smoke, test:reglas, clima:actualizar, crear-admin. (La parte B agrega clima:historico.) Smoke: 93 comprobaciones OK (incluye fotos); test:reglas: 20 OK.

Variables de entorno (`backend/.env.example` las documenta): PORT=3000, HOST=127.0.0.1, MONGODB_URI=mongodb://127.0.0.1:27017/georriesgo_laguna, CORS_ORIGIN=http://localhost:5173 (lista separada por comas), NODE_ENV, JWT_SECRET (mínimo 32 caracteres; el servidor no arranca con uno débil), JWT_EXPIRES_IN=8h, BCRYPT_ROUNDS=10, MODERACION_ALERTAS (en el .env del usuario vale `false`: las alertas de usuarios se publican directo; con `true` quedan pendientes), CLIMA_ACTIVO (false apaga el programador), CLIMA_CRON=*/30 * * * *, CLIMA_TIMEOUT_MS=10000. En producción generar un JWT_SECRET distinto con `openssl rand -hex 32`.

Archivos clave (src/): config/catalogos.js, config/umbrales.js, config/moderacion.js; models/Alerta.js, Usuario.js, Lectura.js; controllers/alertas.controller.js, auth.controller.js, clima.controller.js; routes/alertas.routes.js, auth.routes.js, clima.routes.js; middleware/auth.js (autenticar, autenticarOpcional, requiereRol), validarAlerta.js, validarAuth.js, validarClima.js, logger.js, notFound, errorHandler.js; utils/filtrosAlertas.js, geo.js (haversineKm, puntoEnMunicipio); clima/reglas.js, openMeteo.js, job.js, programador.js. scripts/: seed.js, smoke-test.mjs, test-reglas.mjs, crear-admin.js, clima-actualizar.js.

### Catálogos
- tipos: tormenta_electrica, granizo, tolvanera, calor_extremo, ola_de_calor, frio_extremo, helada, nieve, sequia, inundacion, lluvia_intensa, viento_fuerte, incendio, calidad_aire, agua, sismo, otro
- severidades: baja, media, alta, critica. estatus: activa, resuelta. origenes: automatica, usuario, admin. aprobaciones: pendiente, aprobada, rechazada. roles: usuario, admin.
- Municipios: Coahuila (Torreón, Matamoros, San Pedro de las Colonias, Francisco I. Madero, Viesca) y Durango (Gómez Palacio, Lerdo, Mapimí, Tlahualilo, Cuencamé, San Pedro del Gallo). El estado se calcula en el servidor.
- BBOX: lat 24.0 a 26.9, lng -104.7 a -101.8 (extensión total de los 11 municipios). CENTROS_MUNICIPIOS (aproximados) con radioKm son solo de referencia para centrar el mapa. Un punto manual debe caer dentro del POLÍGONO del municipio elegido: `puntoEnMunicipio` (backend/src/utils/geo.js) lee `data/geo/municipios.geojson` (INEGI 2025; 11 features con propiedades `nombre` idéntico al catálogo, `estado` y `cvegeo`; se regenera con `data/geo/generar-municipios.mjs`; fuente y claves en el README raíz). Ese mismo archivo es la fuente única para el frontend.
- MUNICIPIOS_MONITOREADOS (clima automático): Torreón, Gómez Palacio, Lerdo, Matamoros.

### Modelos (Mongo: base `georriesgo_laguna`)
- alertas: titulo, descripcion, tipo, severidad, municipio, estado (calculado), colonia, ubicacion (GeoJSON Point [lng, lat], índice 2dsphere), fechaInicio, fechaFin, estatus, origen, aprobacion, motivoRechazo, creadaPor, revisadaPor, fechaRevision, claveRegla, fuente, valores, simulada, limpiasConsecutivas, timestamps. Índices: {municipio,tipo,estatus}, {fechaInicio:-1}, {aprobacion,fechaInicio}, {creadaPor}, y único parcial {municipio,claveRegla} donde origen='automatica' y estatus='activa'. Lista blanca en POST/PUT: titulo, descripcion, tipo, severidad, municipio, colonia, ubicacion, fechaInicio, fechaFin, estatus. El servidor decide origen, aprobacion, creadaPor y los campos automáticos.
- usuarios: nombre, email (único, minúsculas), passwordHash (select:false, bcryptjs), rol (default usuario).
- lecturas: municipio, fecha (hora UTC), temperatura, sensacion, humedad, lluviaMm, nieveCm, rachasKmh, codigoClima, cape, visibilidadM, pm10, pm25, polvo, ozono, usAqi, fuente. Únicos {municipio,fecha}.

### API (todas bajo /api)
- GET /health (incluye mongo y clima {activo, ultimaEjecucion, ok}).
- Auth: POST /auth/registro {nombre,email,password} (siempre rol usuario; contraseña 8-72, letra y número; 409 si el email existe), POST /auth/login (401 "Credenciales inválidas" genérico), GET /auth/me. Las respuestas traen `token` (JWT HS256) y `data.usuario`. Header: `Authorization: Bearer <token>`.
- Alertas: GET /alertas (público, solo aprobadas; filtros estado, municipio, tipo, severidad, estatus, origen, simulada, desde, hasta, q, page, limit; respuesta {data,total,page,limit}), GET /alertas/catalogos (tipos, severidades, estatus, estados, municipios, centros, monitoreados), GET /alertas/resumen ({total, porSeveridad, porTipo, porMunicipio} de aprobadas y activas), GET /alertas/mias (token; con ?aprobacion=), GET /alertas/pendientes (admin), GET /alertas/:id (token opcional; una no aprobada solo la ve su creador o un admin, si no 404), POST /alertas (token; usuario: 'pendiente' o 'aprobada' según MODERACION_ALERTAS; admin: siempre 'aprobada'), PUT y DELETE /alertas/:id (solo admin), PATCH /alertas/:id/aprobar, /rechazar {motivo 3-300} y /resolver (admin; aprobar/rechazar solo desde pendiente, si no 409).
- Clima: GET /clima/actual (última lectura por municipio monitoreado + edadMinutos + alertasActivas + `atribucion`), POST /clima/actualizar (admin), POST /clima/simular (admin) {municipio, valores:{temperatura, sensacion, rachasKmh, pm10, polvo, lluviaMm, lluvia24hMm, nieveCm, codigoClima, cape, usAqi}}.

### Alertas automáticas (Parte A, ya hecho)
- node-cron cada 30 min (zona America/Monterrey) consulta Open-Meteo (forecast horario con past_hours=24, air-quality y daily con past_days=2/forecast_days=3) en una petición con varias coordenadas; hace upsert en `lecturas`; evalúa `evaluarLectura({lectura, lluvia24hMm, diario})` (funciones puras en clima/reglas.js; umbrales en config/umbrales.js); `sincronizarAlertas(municipio, condiciones, {simulada})` en clima/job.js crea/actualiza alertas automáticas (origen automatica, aprobacion aprobada, ubicacion = centro del municipio) y resuelve tras LIMPIAS_PARA_RESOLVER = 3 ciclos sin cumplirse (excluye las simuladas y la regla 'sequia'). Si una petición a Open-Meteo falla, el ciclo queda ok:false y no toca alertas. Ciclo inicial 10 s después de arrancar si no hay lecturas de menos de 45 min. Exclusión mutua entre ciclos.
- Reglas (umbrales propuestos, editables): calor_extremo ≥40/43/45 °C; ola_de_calor (tmax ≥40 en 3 días seguidos incluyendo hoy); frio_extremo sensación ≤3/0/-5; helada ≤0/-3; ola_de_frio (tipo frio_extremo, tmin ≤5 en 3 días); tolvanera (rachas ≥50/65/80 y pm10 ≥100 o polvo ≥50); viento_fuerte ≥60/75/90; tormenta_electrica (código 95 media, 97 alta, 96/99 crítica); granizo ESTIMADO (código 95-99 y CAPE ≥2000/3000); lluvia_intensa ≥10/20/40 mm/h; inundacion (24 h ≥50/80 mm); nieve (>0 media, ≥2 cm alta); calidad_aire (US AQI ≥101/151/201). Dato null nunca dispara.
- Simulación (para demo; diciembre es invierno y no habrá calor real): alertas con simulada=true, título "[SIMULACIÓN] ...", no se resuelven solas. Una simulada y una real de la misma regla y municipio no pueden estar activas a la vez (índice único).

### Hechos verificados de Open-Meteo (no inventar otros)
- Forecast https://api.open-meteo.com/v1/forecast: variables usadas temperature_2m, apparent_temperature, relative_humidity_2m, precipitation, snowfall, weather_code, cape, wind_gusts_10m, visibility; daily temperature_2m_max/min y precipitation_sum (exige timezone). past_days 0-92. Varias coordenadas separadas por coma.
- NO hay lightning_potential ni hail para México. Los códigos 96/99 casi no aparecen con modelos globales (tormenta = 95/97). Granizo = solo estimación.
- Air Quality https://air-quality-api.open-meteo.com/v1/air-quality: pm10, pm2_5, dust, ozone, us_aqi. Resolución global ~45 km (las 4 ciudades dan valores casi iguales).
- Archive https://archive-api.open-meteo.com/v1/archive: requiere start_date y end_date; daily temperature_2m_max/min y precipitation_sum; usar models=era5 (consistencia histórica); ~5 días de retraso; el weather_code histórico no sirve para tormentas.
- Atribución obligatoria: "Open-Meteo.com" y CAMS. La API la devuelve en `atribucion` de /clima/actual; el frontend debe mostrarla en el pie.
- Licencia gratuita solo no comercial; revisar límites en su página de precios si se hacen cargas grandes.

## 5. Decisiones ya tomadas (no reabrir)
- Moderación con interruptor `MODERACION_ALERTAS`. El admin se crea con `npm run crear-admin` (interactivo), nunca por la API. Admin real ya creado y su login funciona.
- Captura de una alerta en el frontend: el usuario coloca un pin en el mapa (clic o arrastre) y el municipio y el estado se autollenan por punto en polígono con `data/geo/municipios.geojson` (el frontend DEBE importar ese archivo; mismos polígonos que valida el backend). El dropdown de municipio sigue editable como respaldo; si el clic cae fuera de todos los polígonos se muestra un aviso y no se permite enviar. Si el usuario cambia el municipio a mano, el mapa se centra con `centros` de /alertas/catalogos y el pin debe quedar dentro del polígono. Leaflet usa [lat, lng] y GeoJSON [lng, lat]: cuidar el orden. El botón "Usar mi ubicación" solo funciona con HTTPS (o localhost).
- Mapa: Leaflet (react-leaflet) con teselas Stadia Maps "Alidade Smooth" (plan gratis no comercial; ?api_key=... o autenticación por dominio; atribución "© Stadia Maps © OpenMapTiles © OpenStreetMap"). Si el profesor exige teselas propias: alternativa PMTiles con protomaps-leaflet servido por Nginx.
- Mobile first (Tailwind), se presenta en laptop. Gráficas con Recharts (ResponsiveContainer). El mapa necesita altura definida (por ejemplo h-[60vh]) o Leaflet no se ve.
- La app debe decir con honestidad: granizo estimado, sin rayos, calidad del aire de ~45 km, alertas simuladas marcadas.

## 6. Parte B del backend (fase 3B): HECHA y commiteada
Ver el prompt de la sección 9. Resumen: modelo HistoricoDiario, backfill ERA5 (`npm run clima:historico`), detección de sequía (lluvia de los últimos 90 días contra el promedio histórico, solo con ≥10 años), cron diario a las 06:00, y GET /api/clima/historial. El backfill completo (`npm run clima:historico`, desde 2005-01-01) lo ejecuta el usuario; hasta entonces el historial y la sequía tienen pocos datos. Hecho también: validación del punto por polígono y BBOX ampliado (ver sección 4).

## 7. Frontend: HECHO (carpeta `frontend/`, rama `frontend` en GitHub)
React 19 + Vite + React Router 7, CSS propio (SIN Tailwind, decisión del usuario), react-leaflet, Recharts (Historial con carga diferida). Nombre de la app: "Georriesgo Laguna". Detalle de estructura, rutas y convenciones en `frontend/README.md`.
- 12 rutas: `/` Inicio, `/mapa`, `/alertas/:id`, `/login` (entrar y registrarse), `/alertas/nueva`, `/alertas/:id/editar` (admin), `/mis-alertas`, `/admin/moderacion` (admin), `/perfil`, `/historial` (pestañas clima y alertas por semana y tipo), `/acerca`, 404.
- Decisiones: "Grave" y "Urgente" de los diseños = severidad `critica`; el mapa dibuja marcadores y halos de color por severidad (visuales) y resalta el polígono del municipio; el pin autollena municipio y estado con punto en polígono propio sin dependencias (`utils/geo.js`, `npm run test:geo` lo compara con el backend); teselas Stadia sin clave (autorización por dominio) con respaldo a OpenStreetMap tras 4 errores de teselas; la clave `VITE_STADIA_KEY` es opcional. No se implementó "Asignar a Protección Civil".
- Fotos opcionales (backend con multer): hasta 3 por alerta, 3 MB c/u, JPG/PNG/WebP, `POST/DELETE /api/alertas/:id/fotos`, servidas en `/api/uploads/:archivo`, guardadas en `backend/uploads/` (fuera de Git). Smoke: 93 comprobaciones; test:reglas: 20.
- Ya no está vacía: el diseño de Figma (capturas Gemini) se siguió como referencia de estilo. Sin verificación visual automática: el navegador de Copilot no alcanza los puertos del servidor remoto; el usuario revisa en el navegador.
- Un "reporte" ciudadano = Alerta con origen `usuario`; queda `pendiente` solo con MODERACION_ALERTAS=true. El usuario la dejó en `false` y presentará la moderación como mejora futura (el panel ya existe).
- Posible rediseño por otra persona: crea una rama, cambia `frontend/src/index.css` y componentes, PR; se publica con `bash deploy/redeploy.sh`.

## 8. Despliegue en OCI: HECHO (publicado)
- Web: http://23130551.fs1.jcarlos19.com y http://157.151.234.179 (solo HTTP; sin HTTPS no funciona "Usar mi ubicación"). Nginx 1.20 en el 80 sirve el build copiado a `/usr/share/nginx/html/georriesgo` (SELinux Enforcing no deja leer /home/rocky) y hace proxy de `/api` a 127.0.0.1:3000; config en `deploy/nginx-georriesgo.conf` (`client_max_body_size 12m`). `setsebool -P httpd_can_network_connect 1` aplicado. firewalld: http y dns abiertos; OCI: 22, 80 y 53 (TCP/UDP).
- API con PM2 (`georriesgo-api`, una sola instancia, `pm2 save` y `pm2 startup` hechos, servicio `pm2-rocky`).
- DNS: el subdominio está delegado a esta instancia, que corre BIND (named) autoritativo solo para esa zona (`/var/named/23130551.fs1.jcarlos19.com.hosts`, A a la IP pública). `/etc/named.conf` editado (respaldo `named.conf.bak`): listen-on con 10.0.0.188, `allow-query { any; }`, `recursion no`. Resuelve desde internet. Webmin también está instalado.
- Redeploy: `bash deploy/redeploy.sh` (git pull, npm install, build, copia, reload). README raíz documenta todo.
- Pendiente del usuario: en `backend/.env` poner `NODE_ENV=production` y un `JWT_SECRET` nuevo (`openssl rand -hex 32`) y `pm2 restart georriesgo-api --update-env`; decidir HTTPS (Let's Encrypt, necesita puerto 443) y fusionar la rama `frontend` a `main` antes de la entrega; revisar `git ls-files` sin .env ni node_modules y poner tag.
- Guion de demo (5 min): mapa público y clima actual, registro/login como usuario, crear alerta con pin (y foto), entrar como admin (editar/resolver/eliminar; moderar si se activa la moderación), simular una alerta automática (`POST /api/clima/simular`), ver historial y gráficas.

- Rediseño: la rama `frontend-v2` (Fernanda Nuncio, usuario git `fernuncio`) se fusionó en `frontend`: el mapa es `/`, el resumen pasó a `/resumen` y `/historial` redirige al mapa. Equipo: Gerardo Arreola (backend) y Fernanda Nuncio (frontend). Commits: el usuario pidió como co-autor solo a fernuncio (`Co-authored-by: fernuncio <196744015+fernuncio@users.noreply.github.com>`), nunca a Copilot.
- Reinicio probado: SELinux bloqueaba a systemd (ejecutar pm2 y leer pm2.pid en /home). Arreglado con `semanage fcontext` bin_t en la ruta de nvm/pm2, drop-in `PIDFile=` en pm2-rocky y `enable named`. Ver README raíz, paso 5 del despliegue. `npm run crear-demo` crea admin@demo.local / usuario@demo.local (contraseñas públicas en el README). `setup-windows.ps1` (en la raíz) instala todo en Windows. Pendiente: merge a `main` y tag.

## 9. PROMPT PARA LA PARTE B DEL BACKEND (fase 3B)
Usar en un chat nuevo en modo Agent con Sonnet. Los comandos de verificación siguen las reglas de la sección 3.

Tarea: implementar la Parte B de la fase 3 en backend/ (sin tocar frontend/).

PASO 0 (verificar): node -v, systemctl is-active mongod, ping a Mongo, `git status --short` (debe estar limpio o solo con cambios conocidos), `npm run test:reglas` y, con la API en el puerto 3010 (`PORT=3010 CLIMA_ACTIVO=false`), `PORT=3010 npm run smoke` como línea base. Salida a internet: curl a Open-Meteo = 200. Si algo falla, detente.

B1 - Modelo src/models/HistoricoDiario.js (colección historico_diario): municipio (enum monitoreados), fecha (String 'YYYY-MM-DD'), tmax, tmin, lluviaMm, fuente ('era5'). Índice único {municipio:1, fecha:1}.

B2 - Servicios:
- clima/openMeteo.js: agrega obtenerHistoricoDiario(municipio, desde, hasta) con la Archive API (daily=temperature_2m_max,temperature_2m_min,precipitation_sum, models=era5, timezone=America/Monterrey, timeformat iso8601) y obtenerLluviaDiaria(municipios) con forecast daily precipitation_sum y past_days=90 (usa la misma función `pedir` con reintentos).
- clima/sequia.js: evaluarSequia pura: lluvia acumulada de los últimos 90 días ÷ promedio histórico de esa misma ventana de 90 días calendario (HistoricoDiario, años completos). Razón ≤ 0.5 media / ≤ 0.3 alta / ≤ 0.15 crítica. Solo evalúa si hay al menos 10 años de histórico; si no, no dispara. Tipo 'sequia', claveRegla 'sequia'. Agrega los umbrales a config/umbrales.js.
- sincronizarSequia(municipio, condicion): reutiliza el índice único parcial; crea o actualiza la alerta (ubicación = centro del municipio, origen automatica, aprobada). Importante: sincronizarAlertas del ciclo de 30 minutos EXCLUYE 'sequia' a propósito; aquí debe resolverse por su cuenta: si la regla deja de cumplirse, suma limpiasConsecutivas, y a las 3 evaluaciones diarias seguidas pasa a 'resuelta' con fechaFin.
- clima/programador.js: agrega un cron diario a las 06:00 (timezone America/Monterrey, respetando CLIMA_ACTIVO) que evalúa la sequía de cada municipio monitoreado; una falla de red solo se registra, nunca tumba el proceso ni resuelve alertas.

B3 - Script scripts/clima-historico.js (`npm run clima:historico`): backfill ERA5 diario a HistoricoDiario con bulkWrite en bloques de 1000 y upsert; argumentos --desde=YYYY-MM-DD (default 2005-01-01) y --hasta (default hoy menos 7 días); una petición por municipio monitoreado con 2 s de espera entre peticiones; muestra progreso; idempotente.

B4 - Endpoint GET /api/clima/historial (público; declara la ruta en clima.routes.js): query municipio (requerido, monitoreado), desde y hasta (YYYY-MM-DD; por defecto últimos 30 días; máximo 3660 días, 400 si excede o si son inválidas). Devuelve serie diaria ascendente [{ fecha, tmax, tmin, lluviaMm, rachaMaxKmh, pm10Max, usAqiMax }] combinando HistoricoDiario (cuando existe ese día) con la agregación diaria de `lecturas` para los días sin histórico (agrupar por día en la zona America/Monterrey). Campos sin dato = null.

B5 - Pruebas y documentación:
- test-reglas.mjs: evaluarSequia con razones en cada nivel y justo en los umbrales, sin histórico suficiente (<10 años) y con datos null.
- smoke-test.mjs (sin internet; pasa con CLIMA_ACTIVO=false): historial 400 sin municipio, 400 con rango mayor a 3660 días, 400 con fechas inválidas, 200 con municipio válido; con documentos temporales en historico_diario y lecturas (insertados con Mongoose y borrados al terminar) verifica la combinación de ambas fuentes.
- README de backend/: documenta historial, sequía, backfill y la limitación de comparar pronóstico reciente contra ERA5; agrega clima:historico a la lista de scripts y el endpoint a la tabla.

VERIFICACIÓN B: (1) `npm run test:reglas` y smoke completo en el puerto 3010 con CLIMA_ACTIVO=false; (2) prueba corta `npm run clima:historico -- --desde=2025-01-01` y conteo de historico_diario; NO ejecutar el backfill completo, lo hará el usuario; (3) getIndexes de historico_diario; (4) `git status --short` sin .env ni node_modules, sin datos de prueba, API detenida. Entregar checklist ✅/❌, archivos cambiados y cualquier diferencia con la documentación de Open-Meteo.