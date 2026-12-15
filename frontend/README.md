# Georriesgo Laguna - Frontend

SPA de alertas de clima y desastres naturales de la Comarca Lagunera. React 19 · Vite · React Router 7 · Leaflet (react-leaflet) · Recharts. CSS propio (sin Tailwind), móvil primero.

## Cómo correr

```bash
npm install
cp .env.example .env
npm run dev        # http://127.0.0.1:5173; Vite hace proxy de /api a http://127.0.0.1:3000
npm run lint
npm run build      # genera dist/
npm run test:geo   # compara el punto en polígono del frontend con el del backend
```

| Variable | Descripción |
|---|---|
| VITE_API_URL | Base de la API. Por defecto `/api` (proxy de Vite en desarrollo y de Nginx en producción) |
| VITE_STADIA_KEY | Opcional. Stadia Maps autoriza por dominio; sin clave y en `localhost` el mapa cambia solo a OpenStreetMap |

Las variables `VITE_*` se incrustan al compilar: tras cambiarlas hay que repetir `npm run build`.

## Rutas

| Ruta | Página | Acceso |
|---|---|---|
| `/` y `/mapa` | Mapa con filtros, buscador, lista e historial de clima | público |
| `/resumen` | Inicio: clima actual, resumen y últimas alertas | público |
| `/alertas/:id` | Detalle (fotos, mapa, acciones de admin) | público (las no aprobadas solo su creador o un admin) |
| `/login` | Entrar y registrarse | público |
| `/historial` | Redirige al mapa (el historial vive dentro del mapa) | público |
| `/acerca` | Metodología, umbrales, limitaciones y fuentes | público |
| `/alertas/nueva` | Nuevo reporte con pin y fotos opcionales | sesión iniciada |
| `/mis-alertas` | Estado de mis reportes y motivo de rechazo | sesión iniciada |
| `/perfil` | Datos y cerrar sesión | sesión iniciada |
| `/alertas/:id/editar` | Editar alerta | admin |
| `/admin/moderacion` | Aprobar o rechazar pendientes | admin |

Un "reporte" ciudadano es una alerta con `origen: 'usuario'`; no hay endpoint aparte. Queda `pendiente` solo si el backend corre con `MODERACION_ALERTAS=true`; con `false` se publica directo.

## Estructura de `src/`

- `pages/`: una por ruta. `PaginaFormulario.jsx` sirve crear y editar.
- `components/`: `Layout` (cabecera, navegación y pie), `RutaProtegida`, `FormularioAlerta`, `PinMapa`, `CapaBase` (teselas Stadia con respaldo), `TarjetaAlerta`, `AccionesModeracion`, `HistorialClima`, `HistorialAlertas`, `Atribucion`, etc.
- `services/api.js`: único lugar que llama a `fetch`. Guarda el token en localStorage, adjunta `Authorization` y, ante un 401 con sesión activa, cierra la sesión. Los errores son `ErrorApi` con `status` y `detalles`.
- `context/AuthContext.jsx`: `useAuth()` entrega `usuario`, `esAdmin`, `iniciarSesion`, `registrar` y `cerrarSesion`.
- `hooks/useApi.js`: `{ data, error, cargando, recargar }` para una llamada estable (envolverla en `useCallback`).
- `utils/`: `etiquetas.js` (nombres y colores de tipos y severidades), `fechas.js`, `geo.js` (punto en polígono) y `mapa.js`.
- `data/municipios.js`: importa `../data/geo/municipios.geojson` de la raíz del repo (`?raw`), la misma fuente que valida el backend.
- `index.css`: todo el diseño. Los colores y medidas están en variables `:root` al inicio (`--azul`, `--naranja`, `--sev-*`, etc.); cambiar el tema empieza ahí.

## Convenciones importantes

- **Orden de coordenadas:** Leaflet usa `[lat, lng]` y GeoJSON/API `[lng, lat]`. Se convierte solo en los bordes (`Mapa.jsx`, `FormularioAlerta.jsx`).
- **Severidad:** `baja`, `media`, `alta`, `critica`. En los diseños "Grave" y "Urgente" corresponden a `critica`.
- **Municipio por pin:** al tocar el mapa se detecta con `municipioEnPunto`; si cae fuera de los 11 polígonos o del municipio elegido, se avisa y no se puede enviar. El dropdown sigue editable como respaldo.
- **Fotos:** opcionales, hasta 3 de 3 MB (JPG, PNG o WebP). Se crea la alerta (JSON) y después se suben con `POST /alertas/:id/fotos`.
- **Honestidad de datos:** granizo estimado, sin rayos, calidad del aire de ~45 km y alertas simuladas marcadas. Mantener esos avisos al rediseñar.
- **Atribuciones obligatorias** (pie de la app y del mapa): INEGI, Open-Meteo.com y CAMS, y © Stadia Maps © OpenMapTiles © OpenStreetMap.

## Cambiar el diseño

Crea una rama, cambia `index.css` y los componentes, y verifica con `npm run lint` y `npm run build`. Abre un Pull Request. Publicar es `bash deploy/redeploy.sh` en el servidor (ver README raíz).
